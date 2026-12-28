require "rails_helper"

# Etapa 2 do ROADMAP (inclui ARCH-016). Duas contas fictícias: tudo o que "a"
# tenta sobre "b" responde como se o registro não existisse, e "b" não muda.
RSpec.describe "Isolamento entre usuários", type: :request do
  let(:a) { create(:user) }
  let(:b) { create(:user) }
  let(:headers) { auth_headers_for(a) }
  let(:missing) { 999_999_999 }
  let!(:mine) { records_for(a, "DADO-DE-A") }
  let!(:theirs) { records_for(b, "DADO-DE-B") }

  def records_for(user, tag)
    today = Date.current
    account = create(:account, user:, name: "#{tag} cartão", account_type: "credit_card", opening_balance: 7777,
      saldo_fatura_atual: 5555, juros_rotativo_am: 10)
    other_account = create(:account, user:, name: "#{tag} conta")
    income = create(:category, :income, user:, name: "#{tag} renda")
    category = create(:category, user:, name: "#{tag} gasto", reimbursed_by_category: income)
    member = create(:member, user:, name: "#{tag} portador")
    transaction = create(:transaction, user:, account:, category:, member:, description: "#{tag} compra",
      amount: 4321, transaction_type: "debit", occurred_on: today)
    create(:transaction, user:, account:, category: income, member:, description: "#{tag} salário",
      amount: 8765, transaction_type: "credit", occurred_on: today)
    create(:transaction, user:, account: nil, category: nil, member: nil, description: "#{tag} sem conta",
      amount: 11, occurred_on: today)
    transfer = TransferService.new(user, source_account: account, destination_account: other_account, amount: 99,
      occurred_on: today, description: "#{tag} transferência").create
    budget = create(:budget, user:, category:, amount_limit: 6543, period_month: today.month, period_year: today.year)
    investment = create(:investment, user:, account:, name: "#{tag} papel", quantity: 10, average_price: 3210)
    create(:net_worth_snapshot, user:, year: today.year, month: today.month, net_worth: 123_456)

    { accounts: account, other_account:, income:, categories: category, members: member, transactions: transaction,
      transfers: transfer.debit, credit: transfer.credit, budgets: budget, investments: investment }
  end

  def everything_of(user)
    [ Account, Category, Member, Transaction, Budget, Investment, NetWorthSnapshot, AuditLog ]
      .map { |model| model.where(user_id: user.id).order(:id).map(&:attributes) } << user.reload.attributes
  end

  def call_api(verb, path, body = {})
    process(verb, "/api/v1/#{path}", params: verb == :get ? nil : body.to_json, headers: headers)
    [ response.status, response.body ]
  end

  def expect_same_refusal(verb, path, missing_path = path, body: {}, missing_body: body)
    before = everything_of(b)
    refusal = call_api(verb, path, body)

    expect(refusal.first).to be_between(400, 499), "#{verb} #{path}: #{refusal}"
    expect(refusal).to eq(call_api(verb, missing_path, missing_body)), "#{verb} #{path} distingue alheio de inexistente"
    expect(everything_of(b)).to eq(before)
  end

  # Percorre as rotas reais: um recurso novo sem registro acima falha aqui.
  it "recusa o id alheio em toda rota que recebe um" do
    routes = Rails.application.routes.routes.filter_map do |route|
      path = route.path.spec.to_s.delete_prefix("/api/v1/").delete_suffix("(.:format)")
      [ route.verb.downcase.to_sym, path ] if path.include?(":id")
    end
    expect(routes).not_to be_empty

    routes.each do |verb, path|
      id = theirs.fetch(path.split("/").first.to_sym).id
      expect_same_refusal(verb, path.sub(":id", id.to_s), path.sub(":id", missing.to_s),
        body: { name: "x", description: "x", amount: 1, amount_limit: 1 })
    end
  end

  it "recusa a outra ponta de uma transferência alheia" do
    id = theirs[:credit].id
    expect_same_refusal(:patch, "transfers/#{id}", "transfers/#{missing}", body: { amount: 1 })
    expect_same_refusal(:patch, "transactions/#{id}", "transactions/#{missing}", body: { amount: 1 })
    expect_same_refusal(:delete, "transactions/#{id}", "transactions/#{missing}")
  end

  it "recusa transferência com origem ou destino alheio" do
    own = mine[:accounts].id
    [ %i[source_account_id destination_account_id], %i[destination_account_id source_account_id] ].each do |alien, other|
      body = { amount: 5, occurred_on: Date.current, description: "x", other => own }
      expect do
        expect_same_refusal(:post, "transfers", body: body.merge(alien => theirs[:accounts].id),
          missing_body: body.merge(alien => missing))
      end.not_to change(Transaction, :count)
    end
  end

  it "não atravessa contas nem quando o identificador do par coincide" do
    Transaction.where(id: [ theirs[:transfers].id, theirs[:credit].id ])
      .update_all(transfer_pair_id: mine[:transfers].transfer_pair_id)
    before = everything_of(b)
    id = mine[:transfers].id

    expect(call_api(:patch, "transfers/#{id}", { amount: 7 }).first).to eq(200)
    expect(call_api(:delete, "transactions/#{id}").first).to eq(204)
    expect(call_api(:post, "transactions/#{id}/restore").first).to eq(200)
    expect(everything_of(b)).to eq(before)
  end

  it "recusa referência alheia no corpo, na criação e na atualização" do
    transaction = { description: "x", amount: 1, transaction_type: "debit", occurred_on: Date.current }
    budget = { amount_limit: 1, period_month: 1, period_year: 2030 }
    investment = { name: "x", quantity: 1, average_price: 1 }
    [
      [ :transactions, transaction, :account_id, :accounts ], [ :transactions, transaction, :category_id, :categories ],
      [ :transactions, transaction, :member_id, :members ], [ :budgets, budget, :category_id, :categories ],
      [ :investments, investment, :account_id, :accounts ],
      [ :categories, { name: "x", icon: "wallet" }, :reimbursed_by_category_id, :income ],
      [ :categories, { name: "x", icon: "wallet" }, :reimbursed_by_category_id, :categories ]
    ].each do |resource, body, field, target|
      alien = { field => theirs[target].id }
      ghost = { field => missing }
      expect_same_refusal(:post, resource, body: body.merge(alien), missing_body: body.merge(ghost))
      expect_same_refusal(:patch, "#{resource}/#{mine[resource].id}", body: alien, missing_body: ghost)
    end
    expect_same_refusal(:post, "transactions/assign_account", body: { account_id: theirs[:accounts].id },
      missing_body: { account_id: missing })
  end

  it "ignora user_id e vínculos internos enviados no corpo" do
    internal = { user_id: b.id, parent_id: theirs[:categories].id, merged_into_id: theirs[:categories].id,
                 transfer_pair_id: theirs[:transfers].transfer_pair_id, parent_transaction_id: theirs[:transactions].id }
    before = everything_of(b)
    %i[accounts categories members transactions budgets investments].each do |resource|
      record = mine[resource]
      links = record.attributes.slice(*internal.keys.map(&:to_s))

      expect(call_api(:patch, "#{resource}/#{record.id}", internal).first).to eq(200)
      expect(record.reload.attributes).to include(links)
    end
    status, body = call_api(:post, "accounts", internal.merge(name: "x"))
    expect([ status, JSON.parse(body)["user_id"] ]).to eq([ 201, a.id ])
    expect(everything_of(b)).to eq(before)
  end

  it "lista, relata, busca e exporta o mesmo com ou sem a outra conta" do
    period = "year=#{Date.current.year}&month=#{Date.current.month}"
    paths = %w[accounts categories members transactions investments investments/portfolio budgets audit_logs users/me
      users/me/export reports/data_health reports/net_worth reports/net_worth_history reports/debt_ranking] +
      %w[monthly monthly_series natureza_split reimbursement_coverage].map { |name| "reports/#{name}?#{period}" } +
      [ "budgets/summary?totals=true&#{period}", "transactions?account_id=#{theirs[:accounts].id}",
        "transactions?category_id=#{theirs[:categories].id}", "transactions?member_id=#{theirs[:members].id}",
        "reports/monthly?member_id=#{theirs[:members].id}&#{period}" ]
    read_all = lambda do
      AuditLog.where(user: a, event_type: "EXPORT_DATA").delete_all
      paths.index_with { |path| call_api(:get, path) }
    end

    with_b = read_all.call
    expect(with_b.values.map(&:first).uniq).to eq([ 200 ])
    expect(with_b.values.map(&:last).join).to include("DADO-DE-A")
    expect(with_b.values.map(&:last).join).not_to include("DADO-DE-B")
    b.destroy!
    expect(read_all.call).to eq(with_b)
  end

  it "não importa para conta nem portador alheio" do
    row = { occurred_on: "2026-01-10", description: "Loja", amount: "-10.0" }
    signed = row.merge(token: BankImport::RowSigner.sign(row))
    before = everything_of(b)

    expect do
      call_api(:post, "imports/confirm", { account_id: theirs[:accounts].id, rows: [ signed ] })
      expect(json_response).to include(imported: 0, errors: [ "Linha 1: Conta inválida" ])
      call_api(:post, "imports/confirm", { account_id: mine[:accounts].id, rows: [ signed.merge(member_id: theirs[:members].id) ] })
      expect(json_response).to include(imported: 0, errors: [ "Linha 1: Portador inválido" ])
    end.not_to change(Transaction, :count)
    expect(everything_of(b)).to eq(before)
  end

  it "não afeta a outra conta ao atribuir em lote, sair ou excluir a própria" do
    before = everything_of(b)
    a.update!(password: "Senha#Ficticia1", password_confirmation: "Senha#Ficticia1")

    call_api(:post, "transactions/assign_account", { account_id: mine[:accounts].id })
    expect(json_response).to eq(updated: 1)
    expect(call_api(:post, "users/logout").first).to eq(200)
    delete "/api/v1/users/me", params: { current_password: "Senha#Ficticia1" }.to_json, headers: auth_headers_for(a.reload)

    expect(response).to have_http_status(:no_content)
    expect(everything_of(b)).to eq(before)
    get "/api/v1/users/me", headers: auth_headers_for(b)
    expect(response).to have_http_status(:ok)
  end
end
