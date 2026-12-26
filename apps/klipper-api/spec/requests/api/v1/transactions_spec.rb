require "rails_helper"

RSpec.describe "Transactions API", type: :request do
  let(:user)    { create(:user) }
  let(:headers) { auth_headers_for(user) }
  let(:account)  { create(:account, user: user) }
  let(:category) { create(:category, user: user, icon: "food") }

  # O termo viaja percent-encoded no cabeçalho, como o frontend envia.
  def search_headers(term)
    headers.merge("X-Search" => URI.encode_uri_component(term))
  end

  describe "GET /api/v1/transactions" do
    let!(:june_txn) do
      create(:transaction, user: user, account: account, category: category,
        occurred_on: Date.new(2026, 6, 15))
    end
    let!(:may_txn) do
      create(:transaction, user: user, account: account, category: category,
        occurred_on: Date.new(2026, 5, 10))
    end

    it "returns all transactions for current user" do
      get "/api/v1/transactions", headers: headers
      expect(response).to have_http_status(:ok)
      expect(json_response.length).to eq(2)
    end

    it "filters by year and month" do
      get "/api/v1/transactions?year=2026&month=6", headers: headers
      expect(json_response.length).to eq(1)
      expect(json_response.first[:id]).to eq(june_txn.id)
    end

    it "filters by account_id" do
      other_account = create(:account, user: user)
      create(:transaction, user: user, account: other_account, category: category)
      get "/api/v1/transactions?account_id=#{account.id}", headers: headers
      ids = json_response.map { |t| t[:id] }
      expect(ids).to include(june_txn.id, may_txn.id)
      expect(ids.length).to eq(2)
    end

    it "filters by member_id" do
      member = create(:member, user: user)
      other_member = create(:member, user: user)
      create(:transaction, user: user, account: account, category: category, member: other_member)
      create(:transaction, user: user, account: account, category: category, member: member)

      get "/api/v1/transactions?member_id=#{member.id}", headers: headers
      ids = json_response.map { |t| t[:id] }

      expect(ids.length).to eq(1)
    end

    it "returns 401 without token" do
      get "/api/v1/transactions"
      expect(response).to have_http_status(:unauthorized)
    end

    # UX-09: categoria e busca por descrição no próprio index, combináveis com
    # os demais filtros e com o cursor.
    it "filtra por category_id" do
      other_category = create(:category, user: user)
      other = create(:transaction, user: user, account: account, category: other_category)

      get "/api/v1/transactions?category_id=#{other_category.id}", headers: headers

      expect(json_response.map { |t| t[:id] }).to eq([ other.id ])
    end

    it "busca por trecho da descrição sem diferenciar maiúsculas" do
      farmacia = create(:transaction, user: user, account: account, category: category, description: "Farmácia Pague Menos")

      get "/api/v1/transactions", headers: search_headers("FARMÁCIA pague")

      expect(json_response.map { |t| t[:id] }).to eq([ farmacia.id ])
    end

    it "trata % e _ da busca como texto, não como curinga" do
      literal = create(:transaction, user: user, account: account, category: category, description: "Desconto 10%_off")
      create(:transaction, user: user, account: account, category: category, description: "Desconto 10 reais")

      get "/api/v1/transactions", headers: search_headers("10%_")

      expect(json_response.map { |t| t[:id] }).to eq([ literal.id ])
    end

    it "não quebra com aspas e barra invertida na busca" do
      get "/api/v1/transactions", headers: search_headers("O'Brien \\ \"x\"")

      expect(response).to have_http_status(:ok)
      expect(json_response).to eq([])
    end

    it "trata a barra invertida da busca como texto" do
      com_barra = create(:transaction, user: user, account: account, category: category, description: "Loja A\\B")
      create(:transaction, user: user, account: account, category: category, description: "Loja AB")

      get "/api/v1/transactions", headers: search_headers("A\\B")

      expect(json_response.map { |transaction| transaction[:id] }).to eq([ com_barra.id ])
    end

    it "ignora busca vazia" do
      get "/api/v1/transactions", headers: search_headers(" ")

      expect(json_response.length).to eq(2)
    end

    it "combina categoria, busca, mês e cursor" do
      other_category = create(:category, user: user)
      alvo_novo = create(:transaction, user: user, account: account, category: other_category,
        description: "Uber trabalho", occurred_on: Date.new(2026, 6, 20))
      alvo_antigo = create(:transaction, user: user, account: account, category: other_category,
        description: "Uber casa", occurred_on: Date.new(2026, 6, 2))
      create(:transaction, user: user, account: account, category: category,
        description: "Uber outra categoria", occurred_on: Date.new(2026, 6, 10))
      create(:transaction, user: user, account: account, category: other_category,
        description: "Uber outro mês", occurred_on: Date.new(2026, 5, 10))

      query = "year=2026&month=6&category_id=#{other_category.id}&per_page=1"
      get "/api/v1/transactions?#{query}", headers: search_headers("uber")
      first_page = json_response.map { |t| t[:id] }
      cursor = response.headers["X-Next-Cursor"]
      get "/api/v1/transactions?#{query}&cursor=#{CGI.escape(cursor)}", headers: search_headers("uber")

      expect(first_page + json_response.map { |t| t[:id] }).to eq([ alvo_novo.id, alvo_antigo.id ])
      expect(response.headers["X-Next-Cursor"]).to eq("")
    end

    it "não devolve lançamentos de outro usuário pela categoria nem pela busca" do
      intruso = create(:user)
      categoria_alheia = create(:category, user: intruso)
      create(:transaction, user: intruso, account: create(:account, user: intruso),
        category: categoria_alheia, description: "Segredo alheio")

      get "/api/v1/transactions?category_id=#{categoria_alheia.id}", headers: headers
      expect(json_response).to eq([])

      get "/api/v1/transactions", headers: search_headers("segredo")
      expect(json_response).to eq([])
    end

    it "aceita o termo no limite de 255 caracteres e recusa acima dele" do
      get "/api/v1/transactions", headers: search_headers("á" * 255)
      expect(response).to have_http_status(:ok)

      get "/api/v1/transactions", headers: search_headers("á" * 256)
      expect(response).to have_http_status(:bad_request)
    end

    # Byte nulo e UTF-8 inválido derrubariam a consulta no Postgres com 500.
    { "percent-encoding quebrado" => "%ZZ", "UTF-8 inválido" => "%FF", "byte nulo" => "a%00b" }.each do |caso, valor|
      it "responde 400, e não 500, a termo com #{caso}" do
        get "/api/v1/transactions", headers: headers.merge("X-Search" => valor)

        expect(response).to have_http_status(:bad_request)
        expect(json_response[:error]).to eq("Busca inválida")
      end
    end

    it "responde 400, e não 500, a mês inexistente" do
      get "/api/v1/transactions?year=2026&month=13", headers: headers

      expect(response).to have_http_status(:bad_request)
    end

    # A URL é a mesma com ou sem busca: cache compartilhado entregaria a
    # resposta de um termo para outro.
    it "não permite cache compartilhado da resposta" do
      get "/api/v1/transactions", headers: search_headers("uber")

      expect(response.headers["Cache-Control"]).to include("private", "max-age=0", "must-revalidate")
    end

    # O termo é texto de lançamento: não pode ficar no log da API. O `q` antigo
    # segue filtrado porque uma aba com o frontend anterior ainda o envia.
    it "não grava o termo de busca no log" do
      io = StringIO.new
      captura = ActiveSupport::Logger.new(io, level: :info)
      Rails.logger.broadcast_to(captura)

      get "/api/v1/transactions?q=ficticio-antigo", headers: search_headers("ficticio-novo")

      expect(response).to have_http_status(:ok)
      expect(io.string).to include("/api/v1/transactions")
      expect(io.string).not_to include("ficticio")
    ensure
      Rails.logger.stop_broadcasting_to(captura)
    end
  end

  describe "GET /api/v1/transactions — paginação por cursor" do
    let!(:june_txn) do
      create(:transaction, user: user, account: account, category: category,
        occurred_on: Date.new(2026, 6, 15))
    end
    let!(:may_txn) do
      create(:transaction, user: user, account: account, category: category,
        occurred_on: Date.new(2026, 5, 10))
    end

    it "recorta a resposta em per_page itens e anuncia o próximo cursor" do
      get "/api/v1/transactions?per_page=1", headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response.length).to eq(1)
      expect(json_response.first[:id]).to eq(june_txn.id)
      expect(response.headers["X-Next-Cursor"]).to be_present
    end

    it "anuncia o tamanho nos headers" do
      get "/api/v1/transactions?per_page=1", headers: headers

      expect(response.headers["X-Per-Page"]).to eq("1")
    end

    it "entrega a página seguinte sem repetir a anterior" do
      get "/api/v1/transactions?per_page=1", headers: headers
      cursor = response.headers["X-Next-Cursor"]
      get "/api/v1/transactions?per_page=1&cursor=#{CGI.escape(cursor)}", headers: headers

      expect(json_response.length).to eq(1)
      expect(json_response.first[:id]).to eq(may_txn.id)
      expect(response.headers["X-Next-Cursor"]).to eq("")
    end

    # Cursor que o cliente guardou e ficou obsoleto — a aba passou a noite
    # aberta, os lançamentos daquela faixa sumiram — aponta para antes de tudo
    # que existe hoje. Janela vazia é resposta normal, não erro. Reenviar o
    # `X-Next-Cursor` vazio do fim não serve para testar isso: vazio e ausente
    # são a mesma coisa para a API, e o cliente para de pedir quando o recebe.
    it "devolve uma página vazia quando o cursor está além do fim" do
      esgotado = Base64.urlsafe_encode64("2000-01-01|1", padding: false)

      get "/api/v1/transactions?per_page=1&cursor=#{CGI.escape(esgotado)}", headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response).to eq([])
      expect(response.headers["X-Next-Cursor"]).to eq("")
    end

    it "mantém os filtros ao avançar pelo cursor" do
      get "/api/v1/transactions?year=2026&month=6&per_page=1", headers: headers

      expect(json_response.length).to eq(1)
      expect(json_response.first[:id]).to eq(june_txn.id)
    end

    it "usa 50 por página quando o cliente não pede tamanho" do
      get "/api/v1/transactions", headers: headers

      expect(response.headers["X-Per-Page"]).to eq("50")
      expect(json_response.length).to eq(2)
    end

    # per_page vem do cliente: sem teto, `per_page=999999` desfaz a proteção
    # que a paginação existe para dar.
    it "limita per_page ao teto mesmo se o cliente pedir mais" do
      get "/api/v1/transactions?per_page=9999", headers: headers

      expect(response.headers["X-Per-Page"]).to eq("200")
    end

    it "trata per_page inválido como o padrão" do
      get "/api/v1/transactions?per_page=abc", headers: headers

      expect(response.headers["X-Per-Page"]).to eq("50")
    end

    it "informa que o cursor corrompido é inválido" do
      get "/api/v1/transactions?cursor=nao-e-um-cursor", headers: headers

      expect(response).to have_http_status(:bad_request)
      expect(json_response[:error]).to eq("Cursor inválido")
    end

    it "não mascara ArgumentError que não vem da decodificação do cursor" do
      allow_any_instance_of(Api::V1::TransactionsController)
        .to receive(:paginate_by_cursor).and_raise(ArgumentError, "falha não relacionada ao cursor")

      expect {
        get "/api/v1/transactions", headers: headers
      }.to raise_error(ArgumentError, "falha não relacionada ao cursor")
    end

    it "expõe os headers de paginação ao navegador" do
      get "/api/v1/transactions", headers: headers.merge("Origin" => "http://localhost:3000")

      exposed = response.headers["Access-Control-Expose-Headers"].to_s
      expect(exposed).to include("X-Next-Cursor", "X-Per-Page")
    end

    it "recorta 120 lançamentos em 50 e não repete nem pula registros" do
      user.transactions.delete_all
      120.times do |index|
        create(:transaction, user: user, account: account, category: category,
          occurred_on: Date.new(2026, 1, 1) + index, description: "txn-#{index}")
      end

      ids = []
      cursor = nil
      loop do
        query = "per_page=50#{cursor ? "&cursor=#{CGI.escape(cursor)}" : ""}"
        get "/api/v1/transactions?#{query}", headers: headers
        ids.concat(json_response.map { |txn| txn[:id] })
        cursor = response.headers["X-Next-Cursor"].presence
        break unless cursor
      end

      expect(ids.length).to eq(120)
      expect(ids.uniq.length).to eq(ids.length)
      expect(ids).to eq(user.transactions.order(occurred_on: :desc, id: :desc).pluck(:id))
    end
  end

  describe "GET /api/v1/transactions/:id" do
    let(:txn) { create(:transaction, user: user, account: account, category: category) }

    it "returns the transaction" do
      get "/api/v1/transactions/#{txn.id}", headers: headers
      expect(response).to have_http_status(:ok)
      expect(json_response[:id]).to eq(txn.id)
    end

    it "returns 404 for another user's transaction" do
      other = create(:transaction, user: create(:user),
        account: create(:account, user: create(:user)),
        category: create(:category, user: create(:user), icon: "x"))
      get "/api/v1/transactions/#{other.id}", headers: headers
      expect(response).to have_http_status(:not_found)
    end
  end

  describe "POST /api/v1/transactions" do
    let(:valid_params) do
      {
        account_id: account.id,
        category_id: category.id,
        description: "Compra no mercado",
        amount: 150.0,
        transaction_type: "debit",
        occurred_on: "2026-06-20"
      }
    end

    it "creates a transaction" do
      post "/api/v1/transactions", params: valid_params.to_json, headers: headers
      expect(response).to have_http_status(:created)
      expect(json_response[:description]).to eq("Compra no mercado")
    end

    it "auto-categorizes when no category_id given" do
      create(:category, user: user, name: "Alimentação", category_type: "expense", icon: "food")
      params = valid_params.except(:category_id).merge(description: "Supermercado Extra")
      post "/api/v1/transactions", params: params.to_json, headers: headers
      expect(response).to have_http_status(:created)
      expect(json_response[:category_id]).not_to be_nil
    end

    it "returns errors for invalid params" do
      post "/api/v1/transactions", params: { account_id: account.id, amount: -1 }.to_json, headers: headers
      expect(response).to have_http_status(:unprocessable_content)
    end

    it "rejects a future occurred_on and does not persist the transaction" do
      future_params = valid_params.merge(occurred_on: (Time.zone.today + 1).to_s)
      expect do
        post "/api/v1/transactions", params: future_params.to_json, headers: headers
      end.not_to change(Transaction, :count)
      expect(response).to have_http_status(:unprocessable_content)
    end
  end

  describe "PATCH /api/v1/transactions/:id" do
    let(:txn) { create(:transaction, user: user, account: account, category: category, description: "Old") }

    it "updates the transaction" do
      patch "/api/v1/transactions/#{txn.id}",
        params: { description: "New" }.to_json, headers: headers
      expect(response).to have_http_status(:ok)
      expect(json_response[:description]).to eq("New")
    end
  end

  describe "SEC-04: BOLA em account_id/category_id/member_id (cross-user)" do
    let(:other_user)     { create(:user) }
    let(:other_account)  { create(:account, user: other_user) }
    let(:other_category) { create(:category, user: other_user, icon: "x") }
    let(:other_member)   { create(:member, user: other_user) }

    it "rejects account_id de outro usuário na criação" do
      post "/api/v1/transactions",
        params: { account_id: other_account.id, category_id: category.id, description: "x",
                   amount: 10, transaction_type: "debit", occurred_on: "2026-06-20" }.to_json,
        headers: headers
      expect(response).to have_http_status(:unprocessable_content)
    end

    it "rejects category_id de outro usuário na criação" do
      post "/api/v1/transactions",
        params: { account_id: account.id, category_id: other_category.id, description: "x",
                   amount: 10, transaction_type: "debit", occurred_on: "2026-06-20" }.to_json,
        headers: headers
      expect(response).to have_http_status(:unprocessable_content)
    end

    it "rejects member_id de outro usuário na criação" do
      post "/api/v1/transactions",
        params: { account_id: account.id, category_id: category.id, member_id: other_member.id,
                   description: "x", amount: 10, transaction_type: "debit", occurred_on: "2026-06-20" }.to_json,
        headers: headers
      expect(response).to have_http_status(:unprocessable_content)
    end

    it "rejects account_id de outro usuário na atualização (não passa a somar nos totais da conta alheia)" do
      txn = create(:transaction, user: user, account: account, category: category)
      patch "/api/v1/transactions/#{txn.id}",
        params: { account_id: other_account.id }.to_json, headers: headers
      expect(response).to have_http_status(:unprocessable_content)
      expect(txn.reload.account_id).to eq(account.id)
    end

    it "rejects member_id de outro usuário na atualização" do
      txn = create(:transaction, user: user, account: account, category: category)
      patch "/api/v1/transactions/#{txn.id}",
        params: { member_id: other_member.id }.to_json, headers: headers
      expect(response).to have_http_status(:unprocessable_content)
      expect(txn.reload.member_id).to be_nil
    end
  end

  describe "DELETE /api/v1/transactions/:id" do
    let(:txn) { create(:transaction, user: user, account: account, category: category) }

    it "soft-deletes the transaction and permits restoration" do
      delete "/api/v1/transactions/#{txn.id}", headers: headers
      expect(response).to have_http_status(:no_content)
      expect(txn.reload.deleted_at).to be_present

      post "/api/v1/transactions/#{txn.id}/restore", headers: headers
      expect(response).to have_http_status(:ok)
      expect(txn.reload.deleted_at).to be_nil
    end
  end

  describe "D1 fields" do
    it "accepts kind and status and filters them" do
      transaction = create(:transaction, user: user, account: account, category: category,
        kind: "adjustment", status: "conciliado")

      get "/api/v1/transactions?kind=adjustment&status=conciliado", headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response.map { |row| row[:id] }).to include(transaction.id)
    end
  end

  describe "POST /api/v1/transfers" do
    let(:destination) { create(:account, user: user) }

    it "creates a linked debit and credit and never reports them as income or expense" do
      post "/api/v1/transfers", params: {
        source_account_id: account.id, destination_account_id: destination.id,
        amount: 50, occurred_on: "2026-06-20", description: "Reserva"
      }.to_json, headers: headers

      expect(response).to have_http_status(:created)
      expect(json_response[:debit][:transfer_pair_id]).to eq(json_response[:credit][:transfer_pair_id])
      expect(user.transactions.countable).to be_empty
    end

    it "rejects identical accounts without a partial ledger entry" do
      expect {
        post "/api/v1/transfers", params: {
          source_account_id: account.id, destination_account_id: account.id,
          amount: 50, occurred_on: "2026-06-20", description: "Erro"
        }.to_json, headers: headers
      }.not_to change(Transaction, :count)

      expect(response).to have_http_status(:unprocessable_content)
    end
  end

  describe "single-leg transfer through the generic endpoint" do
    it "rejects kind transfer on create without persisting anything" do
      expect {
        post "/api/v1/transactions", params: {
          account_id: account.id, description: "Pix", amount: 50, occurred_on: "2026-06-20",
          transaction_type: "debit", kind: "transfer"
        }.to_json, headers: headers
      }.not_to change(Transaction, :count)

      expect(response).to have_http_status(:unprocessable_content)
    end

    it "rejects legacy transaction_type transfer on create" do
      expect {
        post "/api/v1/transactions", params: {
          account_id: account.id, description: "Pix", amount: 50, occurred_on: "2026-06-20",
          transaction_type: "transfer"
        }.to_json, headers: headers
      }.not_to change(Transaction, :count)

      expect(response).to have_http_status(:unprocessable_content)
    end

    it "rejects turning a regular entry into a transfer" do
      txn = create(:transaction, user: user, account: account, category: category)

      patch "/api/v1/transactions/#{txn.id}", params: { kind: "transfer" }.to_json, headers: headers

      expect(response).to have_http_status(:unprocessable_content)
      expect(txn.reload.kind).to eq("regular")
    end

    it "still lets an imported single-leg transfer be edited" do
      txn = create(:transaction, user: user, account: account, kind: "transfer")

      patch "/api/v1/transactions/#{txn.id}", params: { kind: "transfer", description: "Pix para reserva" }.to_json,
        headers: headers

      expect(response).to have_http_status(:ok)
      expect(txn.reload.description).to eq("Pix para reserva")
    end
  end

  describe "reconciled entry lock" do
    let(:txn) { create(:transaction, user: user, account: account, category: category, amount: 80, status: "conciliado") }

    it "refuses changing the amount" do
      patch "/api/v1/transactions/#{txn.id}", params: { amount: "90" }.to_json, headers: headers

      expect(response).to have_http_status(:unprocessable_content)
      expect(json_response[:errors].first).to include("desconcilie")
      expect(txn.reload.amount).to eq(80)
    end

    it "refuses unreconciling and changing the amount in the same request" do
      patch "/api/v1/transactions/#{txn.id}", params: { status: "efetivado", amount: "90" }.to_json, headers: headers

      expect(response).to have_http_status(:unprocessable_content)
      expect(txn.reload).to have_attributes(amount: 80, status: "conciliado")
    end

    it "allows description changes and an unchanged amount" do
      patch "/api/v1/transactions/#{txn.id}", params: { amount: "80.00", description: "Mercado do mês" }.to_json,
        headers: headers

      expect(response).to have_http_status(:ok)
      expect(txn.reload.description).to eq("Mercado do mês")
    end

    it "unreconciles as an audited step, after which the amount can change" do
      expect {
        patch "/api/v1/transactions/#{txn.id}", params: { status: "efetivado" }.to_json, headers: headers
      }.to change { AuditLog.where(event_type: "TRANSACTION_UNRECONCILED").count }.by(1)

      patch "/api/v1/transactions/#{txn.id}", params: { amount: "90" }.to_json, headers: headers
      expect(response).to have_http_status(:ok)
      expect(txn.reload.amount).to eq(90)
    end

    it "refuses deletion" do
      delete "/api/v1/transactions/#{txn.id}", headers: headers

      expect(response).to have_http_status(:unprocessable_content)
      expect(txn.reload.deleted_at).to be_nil
    end

    it "refuses deleting a transfer whose other leg is reconciled" do
      destination = create(:account, user: user)
      pair = TransferService.new(user, source_account: account, destination_account: destination,
        amount: 50, occurred_on: Date.new(2026, 6, 20), description: "Reserva").create
      pair.credit.update!(status: "conciliado")

      delete "/api/v1/transactions/#{pair.debit.id}", headers: headers

      expect(response).to have_http_status(:unprocessable_content)
      expect(user.transactions.kept.count).to eq(2)
    end

    it "refuses changing the amount of a reconciled transfer" do
      destination = create(:account, user: user)
      pair = TransferService.new(user, source_account: account, destination_account: destination,
        amount: 50, occurred_on: Date.new(2026, 6, 20), description: "Reserva", status: "conciliado").create

      patch "/api/v1/transactions/#{pair.debit.id}", params: { amount: "30" }.to_json, headers: headers

      expect(response).to have_http_status(:unprocessable_content)
      expect(pair.credit.reload.amount).to eq(50)
    end
  end

  describe "transfer pair integrity" do
    let(:destination) { create(:account, user: user) }
    let!(:pair) do
      TransferService.new(user, source_account: account, destination_account: destination,
        amount: 50, occurred_on: Date.new(2026, 6, 20), description: "Reserva").create
    end

    it "edits both legs when one leg goes through the generic endpoint, keeping it a transfer" do
      patch "/api/v1/transactions/#{pair.debit.id}", params: {
        amount: "30", description: "Reserva mensal", kind: "regular", transaction_type: "debit"
      }.to_json, headers: headers

      expect(response).to have_http_status(:ok)
      expect(pair.debit.reload).to have_attributes(amount: 30, kind: "transfer", description: "Reserva mensal")
      expect(pair.credit.reload).to have_attributes(amount: 30, kind: "transfer", description: "Reserva mensal")
      expect(user.transactions.countable).to be_empty
    end

    it "edits both legs through PATCH /api/v1/transfers/:id" do
      patch "/api/v1/transfers/#{pair.credit.id}", params: { amount: "20" }.to_json, headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response[:debit][:amount].to_d).to eq(20)
      expect(json_response[:credit][:amount].to_d).to eq(20)
    end

    it "deletes and restores both legs together" do
      delete "/api/v1/transactions/#{pair.debit.id}", headers: headers
      expect(user.transactions.kept).to be_empty

      post "/api/v1/transactions/#{pair.debit.id}/restore", headers: headers
      expect(response).to have_http_status(:ok)
      expect(user.transactions.kept.pluck(:id)).to contain_exactly(pair.debit.id, pair.credit.id)
    end
  end

  # As 345 transações importadas antes do UR-2 ficaram sem conta. Enquanto
  # estiverem assim, saldo, caixa e patrimônio não fecham — e corrigir uma a uma
  # não é um pedido razoável.
  describe "POST /api/v1/transactions/assign_account" do
    let!(:orfas) do
      [
        create(:transaction, user: user, account: nil, occurred_on: "2026-06-01"),
        create(:transaction, user: user, account: nil, occurred_on: "2026-06-02")
      ]
    end

    it "returns 401 without token" do
      post "/api/v1/transactions/assign_account", params: { account_id: account.id }
      expect(response).to have_http_status(:unauthorized)
    end

    it "assigns the account to every orphan transaction" do
      post "/api/v1/transactions/assign_account", params: { account_id: account.id }.to_json, headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response[:updated]).to eq(2)
      expect(orfas.map { |t| t.reload.account_id }).to all(eq(account.id))
    end

    it "backfills ids so a later import of assigned rows is duplicated" do
      content = "Data,Descrição,Valor\n01/06/2026,CAFÉ X,-5.00\n"
      CsvImportService.new(user, StringIO.new(content)).call

      post "/api/v1/transactions/assign_account", params: { account_id: account.id }.to_json, headers: headers

      result = CsvImportService.new(user, StringIO.new(content), account_id: account.id).call
      transaction = user.transactions.find_by(description: "CAFÉ X")

      expect(transaction.external_id).to be_present
      expect(result).to have_attributes(imported: 0, duplicates: 1)
    end

    # Só as órfãs: quem já tem conta escolhida não é sobrescrito por uma ação
    # em massa disparada de um banner.
    it "does not touch transactions that already have an account" do
      outra = create(:account, user: user)
      ja_tem = create(:transaction, user: user, account: outra, occurred_on: "2026-06-03")

      post "/api/v1/transactions/assign_account", params: { account_id: account.id }.to_json, headers: headers

      expect(ja_tem.reload.account_id).to eq(outra.id)
      expect(json_response[:updated]).to eq(2)
    end

    it "rejects an account that belongs to someone else" do
      alheia = create(:account, user: create(:user))

      post "/api/v1/transactions/assign_account", params: { account_id: alheia.id }.to_json, headers: headers

      expect(response).to have_http_status(:unprocessable_entity)
      expect(orfas.map { |t| t.reload.account_id }).to all(be_nil)
    end

    it "rejects a missing account_id" do
      post "/api/v1/transactions/assign_account", headers: headers

      expect(response).to have_http_status(:unprocessable_entity)
      expect(orfas.first.reload.account_id).to be_nil
    end

    it "does not touch another user's orphan transactions" do
      alheia = create(:transaction, user: create(:user), account: nil, occurred_on: "2026-06-04")

      post "/api/v1/transactions/assign_account", params: { account_id: account.id }.to_json, headers: headers

      expect(alheia.reload.account_id).to be_nil
    end

    it "reports zero when there is nothing to fix" do
      orfas.each { |t| t.update!(account: account) }

      post "/api/v1/transactions/assign_account", params: { account_id: account.id }.to_json, headers: headers

      expect(json_response[:updated]).to eq(0)
    end
  end
end
