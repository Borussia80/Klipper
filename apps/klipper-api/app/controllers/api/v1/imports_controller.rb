module Api
  module V1
    class ImportsController < BaseController
      before_action :authenticate_request!

      def create
        file = params[:file]
        if file.blank?
          record_import_audit(status: "failure", record_count: 0)
          return render json: { error: "Arquivo não enviado" }, status: :unprocessable_entity
        end

        BankImport::FileGuard.ensure_valid!(file, expected: :csv)

        if params[:account_id].blank?
          record_import_audit(status: "failure", record_count: 0)
          return render json: { error: "Conta de destino obrigatória" }, status: :unprocessable_entity
        end

        checksum = compute_checksum(file)

        import_batch(checksum: checksum) do
          CsvImportService.new(@current_user, file, account_id: params[:account_id]).call
        end
      rescue BankImport::FileGuard::InvalidFile => e
        record_import_audit(status: "failure", record_count: 0)
        render json: { error: e.message }, status: :unprocessable_entity
      end

      def preview
        file = params[:file]
        return render json: { error: "Arquivo não enviado" }, status: :unprocessable_entity if file.blank?

        BankImport::FileGuard.ensure_valid!(file, expected: :pdf)

        result = PdfImportService.new(@current_user, account_id: params[:account_id]).preview(file)

        if result.error?
          render json: { error: result.error }, status: :unprocessable_entity
        else
          render json: { adapter: result.adapter, rows: result.rows, warnings: result.warnings }, status: :ok
        end
      rescue BankImport::FileGuard::InvalidFile => e
        render json: { error: e.message }, status: :unprocessable_entity
      end

      def csv_preview
        file = params[:file]
        return render json: { error: "Arquivo não enviado" }, status: :unprocessable_entity if file.blank?

        BankImport::FileGuard.ensure_valid!(file, expected: :csv)

        if params[:account_id].blank?
          return render json: { error: "Conta de destino obrigatória" }, status: :unprocessable_entity
        end

        result = CsvImportService.new(@current_user, file, account_id: params[:account_id]).preview

        if result.error?
          render json: { error: result.error }, status: :unprocessable_entity
        else
          render json: { adapter: result.adapter, rows: result.rows, warnings: result.warnings }, status: :ok
        end
      rescue BankImport::FileGuard::InvalidFile => e
        render json: { error: e.message }, status: :unprocessable_entity
      end

      def confirm
        if params[:account_id].blank?
          record_import_audit(status: "failure", record_count: 0)
          return render json: { error: "Conta de destino obrigatória" }, status: :unprocessable_entity
        end

        import_batch do
          PdfImportService.new(@current_user, account_id: params[:account_id]).confirm(confirm_rows)
        end
      end

      private

      # O AuditLog é o registro do lote: é imutável, e grava na mesma transação
      # dos lançamentos para nenhum ficar sem origem (UX-10).
      def import_batch(checksum: nil)
        result = AuditLog.transaction do
          yield.tap do |r|
            total = r.imported + r.duplicates
            record_import_audit(
              status: r.errors.empty? || total.positive? ? "success" : "failure",
              record_count: total, checksum: checksum,
              metadata: { source: r.source, account_id: params[:account_id].to_i, imported: r.imported,
                          duplicates: r.duplicates, errors: r.errors.size, transaction_ids: r.transaction_ids }
            )
          end
        end

        render json: { imported: result.imported, duplicates: result.duplicates, errors: result.errors }, status: :ok
      end

      def confirm_rows
        permitted = params.permit(rows: [ :occurred_on, :description, :amount, :installment_number, :installment_total, :page, :member_id, :kind, :token ])[:rows] || []
        permitted.map(&:to_h)
      end

      def record_import_audit(status:, record_count:, checksum: nil, metadata: {})
        AuditLog.create!(
          user: @current_user,
          event_type: "IMPORT_DATA",
          status: status,
          record_count: record_count,
          checksum: checksum,
          metadata: metadata
        )
      end

      def compute_checksum(file)
        Digest::SHA256.hexdigest(file.read)
      ensure
        file.rewind rescue nil
      end
    end
  end
end
