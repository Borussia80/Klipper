module Api
  module V1
    class TransactionsController < BaseController
      PER_PAGE_DEFAULT = 50
      PER_PAGE_MAX = 200

      before_action :set_transaction, only: %i[show update destroy restore]
      before_action :load_search_term, only: :index

      def index
        txns = current_user.transactions.kept.includes(:account, :category)
        txns = txns.in_month(params[:year].to_i, params[:month].to_i) if params[:year] && params[:month]
        txns = txns.where(account_id: params[:account_id]) if params[:account_id]
        txns = txns.where(member_id: params[:member_id]) if params[:member_id]
        txns = txns.where(transaction_type: params[:type]) if params[:type]
        txns = txns.where(kind: params[:kind]) if params[:kind]
        txns = txns.where(status: params[:status]) if params[:status]
        txns = txns.where(category_id: params[:category_id]) if params[:category_id]
        txns = txns.where(description_matches(@search_term)) if @search_term.present?
        return unless valid_cursor?

        render json: paginate_by_cursor(txns.order(occurred_on: :desc, id: :desc))
      rescue Date::Error
        render_error("Período inválido", status: :bad_request)
      end

      # O termo é texto de lançamento: vem percent-encoded em cabeçalho, porque
      # proxies e hosts registram a query string.
      def load_search_term
        @search_term = URI.decode_uri_component(request.headers["X-Search"].to_s)
        raise ArgumentError if !@search_term.valid_encoding? || @search_term.include?("\0") || @search_term.length > 255
      rescue ArgumentError
        render_error("Busca inválida", status: :bad_request)
      end
      private :load_search_term

      # % e _ do termo viram texto. O valor vai como bind, e não embutido no SQL,
      # para que o filtro de logs o oculte (SEC-007).
      def description_matches(term)
        pattern = "%#{Transaction.sanitize_sql_like(term)}%"
        bind = ActiveRecord::Relation::QueryAttribute.new("description", pattern, Transaction.type_for_attribute(:description))
        Transaction.arel_table[:description].matches(Arel::Nodes::BindParam.new(bind))
      end
      private :description_matches

      def valid_cursor?
        return true unless params[:cursor].present?

        decode_cursor(params[:cursor])
        true
      rescue ArgumentError
        render_error("Cursor inválido", status: :bad_request)
        false
      end
      private :valid_cursor?

      def show
        render json: @transaction
      end

      # O extrato importado antes do UR-2 entrou sem conta, e enquanto estiver
      # assim saldo, caixa e patrimônio não fecham. Corrigir uma a uma não é um
      # pedido razoável para trezentas e quarenta e cinco linhas.
      def assign_account
        account = current_user.accounts.find_by(id: params[:account_id])
        return render_error("Conta inválida") if account.nil?

        updated = current_user.transactions.where(account_id: nil).update_all(
          account_id: account.id, updated_at: Time.current
        )
        BankImport::ExternalIdBackfill.new(account).call

        render json: { updated: updated }
      end

      def create
        unless valid_transaction_fks?
          return render json: { errors: [ "Conta, categoria ou portador inválido" ] }, status: :unprocessable_entity
        end
        return render_single_leg_transfer if transfer_requested?

        txn = current_user.transactions.build(transaction_params)
        if txn.category_id.blank?
          auto = AutoCategorizerService.call(txn.description.to_s, current_user)
          txn.category = auto if auto
        end
        if txn.save
          render json: txn, status: :created
        else
          render json: { errors: txn.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def update
        unless valid_transaction_fks?
          return render json: { errors: [ "Conta, categoria ou portador inválido" ] }, status: :unprocessable_entity
        end
        return update_transfer_pair if @transaction.transfer_pair_id.present?
        return render_single_leg_transfer if transfer_requested? && @transaction.kind != "transfer"

        if @transaction.update(transaction_params)
          audit_unreconcile
          render json: @transaction
        else
          render json: { errors: @transaction.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def destroy
        TransferService.soft_delete(@transaction)
        head :no_content
      rescue TransferService::LockedEntry => error
        render json: { errors: [ error.message ] }, status: :unprocessable_entity
      end

      def restore
        TransferService.restore(@transaction)
        render json: @transaction.reload
      end

      private

      # Uma ponta de transferência editada sozinha desfaz o par (L-8): o valor
      # sai de uma conta e não chega na outra. Só valor, data, descrição e
      # situação mudam, e mudam nas duas; tipo, conta e kind são ignorados.
      def update_transfer_pair
        TransferService.update(@transaction, params.permit(:amount, :description, :occurred_on, :status).to_h.symbolize_keys)
        render json: @transaction.reload
      rescue TransferService::InvalidTransfer => error
        render json: { errors: [ error.message ] }, status: :unprocessable_entity
      rescue ActiveRecord::RecordInvalid => error
        render json: { errors: error.record.errors.full_messages }, status: :unprocessable_entity
      end

      # Transferência só nasce com as duas pontas (L-7), por /transfers. Pelo
      # endpoint comum ela seria uma saída sem entrada, ou o contrário.
      def transfer_requested?
        params[:kind] == "transfer" || params[:transaction_type] == "transfer"
      end

      def render_single_leg_transfer
        render json: { errors: [ "Transferência deve ser registrada com origem e destino" ] },
          status: :unprocessable_entity
      end

      # Desconciliar é ação explícita e registrada (C-9).
      def audit_unreconcile
        return unless @transaction.saved_change_to_status&.first == "conciliado"

        TransferService.audit(current_user, "TRANSACTION_UNRECONCILED", @transaction.id)
      end

      # O cursor carrega a última chave da ordenação (data + id). Assim, novos
      # lançamentos não deslocam a próxima página nem fazem um registro repetir.
      # O corpo continua sendo um array para preservar o contrato existente.
      def paginate_by_cursor(scope)
        per_page = params[:per_page].to_i
        per_page = per_page.positive? ? [ per_page, PER_PAGE_MAX ].min : PER_PAGE_DEFAULT

        if params[:cursor].present?
          occurred_on, id = decode_cursor(params[:cursor])
          scope = scope.where(
            "occurred_on < :date OR (occurred_on = :date AND id < :id)",
            date: occurred_on, id: id
          )
        end

        rows = scope.limit(per_page + 1).to_a
        has_next = rows.length > per_page
        rows = rows.first(per_page)

        response.headers["X-Per-Page"] = per_page.to_s
        response.headers["X-Next-Cursor"] = has_next && rows.last ? encode_cursor(rows.last) : ""

        rows
      end

      def encode_cursor(transaction)
        Base64.urlsafe_encode64(
          "#{transaction.occurred_on.iso8601}|#{transaction.id}",
          padding: false
        )
      end

      def decode_cursor(cursor)
        raw = Base64.urlsafe_decode64(cursor.to_s)
        date, id = raw.split("|", 2)
        raise ArgumentError unless date.present? && id.to_i.positive?

        [ Date.iso8601(date), id.to_i ]
      end

      def set_transaction
        @transaction = current_user.transactions.find(params[:id])
      rescue ActiveRecord::RecordNotFound
        render_error("Lançamento não encontrado", status: :not_found)
      end

      def transaction_params
        params.permit(:account_id, :category_id, :member_id, :description, :amount,
          :transaction_type, :kind, :status, :occurred_on, :notes, :installment_total, :installment_number)
      end


      def valid_transaction_fks?
        return false if transaction_params[:account_id].present? &&
          !current_user.accounts.exists?(id: transaction_params[:account_id])
        return false if transaction_params[:category_id].present? &&
          !current_user.categories.exists?(id: transaction_params[:category_id])
        return false if transaction_params[:member_id].present? &&
          !current_user.members.exists?(id: transaction_params[:member_id])

        true
      end
    end
  end
end
