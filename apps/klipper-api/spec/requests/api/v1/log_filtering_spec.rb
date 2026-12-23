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
