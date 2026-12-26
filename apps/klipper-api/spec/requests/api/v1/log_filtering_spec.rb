require "rails_helper"

# SEC-007. Todos os valores são fictícios: textos com FICTICIO, números com 98765.
# As requisições vão sem sessão de propósito: o Rails registra os parâmetros
# antes da autenticação, então a recusa (401) também não pode expor dados.
RSpec.describe "Filtragem de dados pessoais e financeiros no log", type: :request do
  def capture_log(level: :info)
    io = StringIO.new
    capture = ActiveSupport::Logger.new(io, level: level)
    Rails.logger.broadcast_to(capture)
    yield
    io.string
  ensure
    Rails.logger.stop_broadcasting_to(capture)
  end

  def use_production_exception_responses
    allow(Rails.application).to receive(:env_config).and_wrap_original do |original|
      original.call.merge(
        "action_dispatch.show_exceptions" => :all,
        "action_dispatch.show_detailed_exceptions" => false
      )
    end
  end

  sensitive = /FICTICIO|98765/

  {
    "lançamento" => [ "transactions", { amount: 98765.43, description: "FICTICIO", notes: "FICTICIO" } ],
    "transferência" => [ "transfers", { amount: "98765.43", description: "FICTICIO" } ],
    "conta" => [ "accounts", { name: "FICTICIO", institution: "FICTICIO", balance: 98765.1, opening_balance: 98765.2,
                               saldo_fatura_atual: 98765.3, pagamento_minimo: 98765.4, juros_rotativo_am: 98765.5,
                               juros_rotativo_aa: 98765.6, iof_projetado: 98765.7 } ],
    "orçamento" => [ "budgets", { amount_limit: 98765.43 } ],
    "investimento" => [ "investments", { ticker: "FICTICIO3", name: "FICTICIO", quantity: 98765, average_price: 98765.43 } ],
    "membro" => [ "members", { name: "FICTICIO" } ],
    "cadastro" => [ "auth/sign_up", { name: "FICTICIO", email: "FICTICIO@example.com", password: "x" } ]
  }.each do |label, (path, params)|
    it "não expõe #{label}" do
      log = capture_log { post "/api/v1/#{path}", params: params, as: :json }

      expect(log).to include("/api/v1/#{path}", "Parameters:")
      expect(log).not_to match(sensitive)
    end
  end

  it "não expõe o perfil, nem em lista" do
    log = capture_log do
      patch "/api/v1/users/me", params: { name: "FICTICIO", own_cpf_mask: "***.987.65*-**", own_names: %w[FICTICIO] }, as: :json
    end

    expect(log).to include("Parameters:")
    expect(log).not_to match(/FICTICIO|987\.65/)
  end

  it "não expõe os ativos consultados, no caminho nem nos parâmetros" do
    log = capture_log { get "/api/v1/quotes?tickers=FICTICIO3" }

    expect(log).to include("/api/v1/quotes")
    expect(log).not_to match(sensitive)
  end

  it "não expõe o nome do arquivo de extrato" do
    file = Rack::Test::UploadedFile.new(StringIO.new("a"), "text/csv", original_filename: "extrato-FICTICIO.csv")

    log = capture_log { post "/api/v1/imports/csv_preview", params: { file: file, account_id: 7 } }

    expect(log).to include("csv_preview", "account_id")
    expect(log).not_to match(sensitive)
  end

  it "filtra parâmetros aninhados em qualquer nível" do
    log = capture_log do
      post "/api/v1/transactions", params: { transaction: { amount: 98765, extra: [ { description: "FICTICIO" } ] } }, as: :json
    end

    expect(log).to match(/"extra" ?=>/)
    expect(log).not_to match(sensitive)
  end

  it "preserva o que serve ao diagnóstico" do
    log = capture_log do
      post "/api/v1/transactions", params: { account_id: 4242, category_id: 4343, occurred_on: "2026-06-15", kind: "regular",
        status: "previsto", transaction_type: "debit", opening_balance_on: "2026-01-02", amount: 1 }, as: :json
    end

    expect(log).to include("TransactionsController#create", "Completed 401", "4242", "4343", "2026-06-15",
      "regular", "previsto", "debit", "2026-01-02")
  end

  it "registra a falha de parsing sem incluir o corpo inválido" do
    description = "DESCRICAO_FICTICIA_JSON"
    headers = auth_headers_for(create(:user)).merge("CONTENT_TYPE" => "application/json")
    use_production_exception_responses
    log = capture_log(level: :debug) do
      post "/api/v1/transactions", params: %({"description":"#{description}",), headers: headers
    end

    expect(response).to have_http_status(:bad_request)
    expect(log).to include("Error occurred while parsing request parameters")
    expect(log).not_to include(description)
  end

  it "registra a classe de erro inesperado sem registrar valores da mensagem do banco" do
    value = "VALOR_FICTICIO_DO_BANCO"
    email = "falha-ficticia@example.com"
    allow(User).to receive(:find_by).with(email: email)
      .and_raise(ActiveRecord::NotNullViolation, "DETAIL: Failing row contains (#{value})")
    use_production_exception_responses

    log = capture_log do
      post "/api/v1/password_resets", params: { email: email }, as: :json
    end

    expect(response).to have_http_status(:internal_server_error)
    expect(log).to include("ActiveRecord::NotNullViolation", "app/controllers/api/v1/password_resets_controller.rb")
    expect(log).not_to include(value)
  end

  it "permite buscar transações sem registrar o termo da busca" do
    user = create(:user)
    account = create(:account, user: user)
    category = create(:category, user: user)
    term = "BuscaFicticiaDoUsuario" # sem "_": o escape do LIKE esconderia o vazamento
    matched = create(:transaction, user: user, account: account, category: category, description: term)
    create(:transaction, user: user, account: account, category: category, description: "Outro lançamento")
    headers = auth_headers_for(user).merge("X-Search" => URI.encode_uri_component(term))

    log = capture_log(level: :debug) { get "/api/v1/transactions", headers: headers }

    expect(response).to have_http_status(:ok)
    expect(json_response.map { |transaction| transaction[:id] }).to eq([ matched.id ])
    expect(log).to include("TransactionsController#index", "Completed 200")
    expect(log).not_to include(term)
  end

  it "preserva o horário de atualização do saldo e oculta o valor no SQL" do
    account = create(:account)
    log = capture_log(level: :debug) do
      account.update_columns(saldo_fatura_atual: 98765.43, saldo_atualizado_em: Time.utc(2026, 6, 15, 10, 30))
    end

    expect(log).to include('UPDATE "accounts"', "2026-06-15")
    expect(log).not_to include("98765")
  end

  it "entrega a redefinição sem gravar o destinatário nem o link do e-mail em debug" do
    user = create(:user, email: "destino-ficticio@example.com")
    token = "TOKEN_FICTICIO_DO_EMAIL"
    message = nil

    log = capture_log(level: :debug) { message = UserMailer.password_reset(user, token).deliver_now }

    expect(message.to).to eq([ user.email ])
    expect(message.body.encoded).to include(token)
    expect(log).to include("Delivered mail")
    expect(log).not_to include(user.email, token)
  end

  it "registra a falha de entrega sem a resposta do SMTP, que pode trazer o destinatário" do
    user = create(:user, email: "destino-ficticio@example.com")
    mail = UserMailer.password_reset(user, "TOKEN_FICTICIO_DO_EMAIL")
    allow_any_instance_of(Mail::TestMailer).to receive(:deliver!)
      .and_raise(Net::SMTPFatalError, "550 5.1.1 <#{user.email}> recusado")

    log = capture_log(level: :debug) { expect { mail.deliver_now }.to raise_error(Net::SMTPFatalError) }

    expect(log).to include("Failed delivery of mail", "Net::SMTPFatalError")
    expect(log).not_to include(user.email, "TOKEN_FICTICIO_DO_EMAIL")
  end

  it "registra o envio desativado como ignorado, não como entregue" do
    mail = UserMailer.password_reset(create(:user, email: "destino-ficticio@example.com"), "TOKEN_FICTICIO_DO_EMAIL")
    mail.perform_deliveries = false

    log = capture_log(level: :debug) { mail.deliver_now }

    expect(log).to include("Skipped delivery of mail")
    expect(log).not_to match(/Delivered mail|destino-ficticio|TOKEN_FICTICIO/)
  end

  it "preserva só a data do saldo, em qualquer caixa, e oculta nomes parecidos" do
    filter = ActiveSupport::ParameterFilter.new(Rails.application.config.filter_parameters)

    filtered = filter.filter("saldo_atualizado_em" => "2026-06-15", "SALDO_ATUALIZADO_EM" => "2026-06-15",
      "saldo_atualizado_em_centavos" => "98765", "Saldo_Fatura_Atual" => "98765",
      "prefixo_saldo_atualizado_em" => "98765", "prefixo\nsaldo" => "98765")

    expect(filtered.values).to eq([ "2026-06-15", "2026-06-15", *[ "[FILTERED]" ] * 4 ])
  end

  it "filtra toda coluna decimal, para que um campo novo não escape" do
    connection = ActiveRecord::Base.connection
    columns = connection.tables.flat_map { |table| connection.columns(table) }.select { |c| c.type == :decimal }.map(&:name).uniq
    filter = ActiveSupport::ParameterFilter.new(Rails.application.config.filter_parameters)

    expect(columns).to include("amount", "balance", "net_worth")
    expect(filter.filter(columns.index_with("98765")).values.uniq).to eq([ "[FILTERED]" ])
  end

  it "filtra os valores do SQL quando o log está em debug" do
    log = capture_log(level: :debug) { create(:transaction, amount: 98765.43, description: "FICTICIO") }

    expect(log).to include('INSERT INTO "transactions"')
    expect(log).not_to match(sensitive)
  end
end
