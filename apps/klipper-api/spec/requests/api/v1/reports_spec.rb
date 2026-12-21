require 'rails_helper'

RSpec.describe "Api::V1::Reports", type: :request do
  let(:user) { create(:user) }
  let(:token) { JwtService.encode(user_id: user.id, token_version: user.token_version) }
  let(:auth_headers) { { "Authorization" => "Bearer #{token}" } }

  describe "GET /api/v1/reports/monthly" do
    let(:cat) { create(:category, user: user, name: "Alimentação", icon: "alimentacao") }

    before do
      create(:transaction, user: user, amount: 150.00, transaction_type: "debit",
             occurred_on: "2026-06-10", category: cat)
      create(:transaction, user: user, amount: 120.50, transaction_type: "debit",
             occurred_on: "2026-06-15", category: nil)
      create(:transaction, user: user, amount: 5000.00, transaction_type: "credit",
             occurred_on: "2026-06-05", category: nil)
      # different month — should NOT appear
      create(:transaction, user: user, amount: 999.00, transaction_type: "debit",
             occurred_on: "2026-05-20", category: cat)
    end

    it "returns 401 without token" do
      get "/api/v1/reports/monthly?year=2026&month=6"
      expect(response).to have_http_status(:unauthorized)
    end

    it "returns monthly summary with correct totals" do
      get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json["year"]).to eq(2026)
      expect(json["month"]).to eq(6)
      expect(json["total_debits"].to_f).to be_within(0.01).of(270.50)
      expect(json["total_credits"].to_f).to be_within(0.01).of(5000.00)
      expect(json["net"].to_f).to be_within(0.01).of(4729.50)
    end

    it "returns the greatest eligible credit even beyond the first transaction page" do
      income = create(:category, :income, user: user)
      member = create(:member, user: user)
      first = create(:transaction, :credit, user: user, category: income, member: member, amount: 8000, occurred_on: "2026-06-01")
      Transaction.insert_all!(Array.new(500) do |index|
        { user_id: user.id, category_id: income.id, member_id: member.id, description: "receita #{index}",
          amount: 1, transaction_type: "credit", occurred_on: Date.new(2026, 6, 20) }
      end)
      create(:transaction, :credit, user: user, category: income, member: member, amount: 20_000, deleted_at: Time.current, occurred_on: "2026-06-21")
      create(:transaction, :credit, user: user, category: income, amount: 30_000, occurred_on: "2026-06-22")
      get "/api/v1/reports/monthly", params: { year: 2026, month: 6, member_id: member.id }, headers: auth_headers
      expect(response).to have_http_status(:ok)
      highlight = json_response[:income_highlight]
      expect(highlight[:category_id]).to eq(first.category_id)
      expect(highlight[:amount].to_d).to eq(8000)
      expect(highlight[:occurred_on]).to eq("2026-06-01")
      expect(json_response[:total_credits].to_d).to eq(8500)
    end

    it "groups spending by category" do
      get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers
      json = JSON.parse(response.body)
      cats = json["by_category"]
      expect(cats).to be_an(Array)
      alimentacao = cats.find { |c| c["category_name"] == "Alimentação" }
      expect(alimentacao).not_to be_nil
      expect(alimentacao["total"].to_f).to be_within(0.01).of(150.00)
    end

    it "includes uncategorized transactions" do
      get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers
      json = JSON.parse(response.body)
      sem_cat = json["by_category"].find { |c| c["category_name"] == "Sem categoria" }
      expect(sem_cat).not_to be_nil
      expect(sem_cat["total"].to_f).to be_within(0.01).of(120.50)
    end

    it "defaults to current month when params omitted" do
      get "/api/v1/reports/monthly", headers: auth_headers
      expect(response).to have_http_status(:ok)
    end

    it "does not include other users' transactions" do
      other = create(:user)
      create(:transaction, user: other, amount: 9999.00, transaction_type: "debit", occurred_on: "2026-06-01")
      get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["total_debits"].to_f).to be_within(0.01).of(270.50)
    end

    it "filters by member_id" do
      member = create(:member, user: user)
      create(:transaction, user: user, amount: 300.00, transaction_type: "debit",
             occurred_on: "2026-06-12", category: cat, member: member)

      get "/api/v1/reports/monthly?year=2026&month=6&member_id=#{member.id}", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["total_debits"].to_f).to be_within(0.01).of(300.00)
    end
  end

  # O painel mostrava orçamento e relatórios vazios sem dizer por quê: as 345
  # transações importadas entraram sem categoria e sem conta. O número tem que
  # estar na tela, senão o usuário conclui que o app não funciona.
  describe "GET /api/v1/reports/data_health" do
    let(:account) { create(:account, user: user) }
    let(:cat) { create(:category, user: user) }

    before do
      create(:transaction, user: user, category: cat, account: account, occurred_on: "2026-06-01")
      create(:transaction, user: user, category: nil, account: account, occurred_on: "2026-06-02")
      create(:transaction, user: user, category: nil, account: nil, occurred_on: "2026-06-03")
      create(:transaction, user: user, category: cat, account: nil, occurred_on: "2026-06-04")
    end

    it "returns 401 without token" do
      get "/api/v1/reports/data_health"
      expect(response).to have_http_status(:unauthorized)
    end

    it "counts the transactions that still lack category or account" do
      get "/api/v1/reports/data_health", headers: auth_headers

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body["transactions"]).to eq(4)
      expect(body["uncategorized"]).to eq(2)
      expect(body["without_account"]).to eq(2)
    end

    it "does not count another user's transactions" do
      other = create(:user)
      create(:transaction, user: other, category: nil, account: nil, occurred_on: "2026-06-05")

      get "/api/v1/reports/data_health", headers: auth_headers

      body = JSON.parse(response.body)
      expect(body["transactions"]).to eq(4)
      expect(body["uncategorized"]).to eq(2)
    end

    it "returns zeros for a user without any transaction" do
      get "/api/v1/reports/data_health", headers: auth_headers_for(create(:user))

      body = JSON.parse(response.body)
      expect(body).to include("transactions" => 0, "uncategorized" => 0, "without_account" => 0)
    end
  end

  describe "GET /api/v1/reports/monthly_series" do
    before do
      create(:transaction, user: user, amount: 5000.00, transaction_type: "credit", occurred_on: "2026-06-05")
      create(:transaction, user: user, amount: 270.50, transaction_type: "debit", occurred_on: "2026-06-10")
      create(:transaction, user: user, amount: 999.00, transaction_type: "debit", occurred_on: "2026-05-20")
      create(:transaction, user: user, amount: 10.00, transaction_type: "debit", occurred_on: "2026-01-02")
    end

    it "returns 401 without token" do
      get "/api/v1/reports/monthly_series?year=2026&month=6"
      expect(response).to have_http_status(:unauthorized)
    end

    it "returns one point per month of the window, oldest first" do
      get "/api/v1/reports/monthly_series?year=2026&month=6&months=6", headers: auth_headers

      expect(response).to have_http_status(:ok)
      points = JSON.parse(response.body)["points"]
      expect(points.length).to eq(6)
      expect(points.map { |p| p["month"] }).to eq([ 1, 2, 3, 4, 5, 6 ])
      expect(points.last["total_credits"].to_f).to be_within(0.01).of(5000.00)
      expect(points.last["net"].to_f).to be_within(0.01).of(4729.50)
      expect(points[1]["total_debits"].to_f).to eq(0.0)
    end

    it "defaults to a six-month window ending on the current month" do
      get "/api/v1/reports/monthly_series", headers: auth_headers

      expect(response).to have_http_status(:ok)
      points = JSON.parse(response.body)["points"]
      expect(points.length).to eq(6)
      expect(points.last).to include("year" => Date.current.year, "month" => Date.current.month)
    end

    it "does not include other users' transactions" do
      other = create(:user)
      create(:transaction, user: other, amount: 9999.00, transaction_type: "debit", occurred_on: "2026-06-01")

      get "/api/v1/reports/monthly_series?year=2026&month=6", headers: auth_headers

      expect(JSON.parse(response.body)["points"].last["total_debits"].to_f).to be_within(0.01).of(270.50)
    end

    it "filters by member_id" do
      member = create(:member, user: user)
      create(:transaction, user: user, amount: 300.00, transaction_type: "debit",
             occurred_on: "2026-06-12", member: member)

      get "/api/v1/reports/monthly_series?year=2026&month=6&member_id=#{member.id}", headers: auth_headers

      expect(JSON.parse(response.body)["points"].last["total_debits"].to_f).to be_within(0.01).of(300.00)
    end

    # Janela é parâmetro de URL: sem teto, um months=100000 vira uma série de
    # cem mil pontos montada em Ruby.
    it "caps the window at two years" do
      get "/api/v1/reports/monthly_series?year=2026&month=6&months=100000", headers: auth_headers

      expect(JSON.parse(response.body)["points"].length).to eq(24)
    end
  end

  describe "GET /api/v1/reports/monthly — agregação por categoria" do
    # Uma query por categoria não quebra teste nenhum: só fica mais lenta
    # conforme o usuário cria categorias, que é quando ninguém está medindo.
    # Por isso o teste é sobre o *crescimento*, não sobre um número absoluto.
    def seed(owner, n_categorias, lancamentos_por_categoria: 1)
      conta = create(:account, user: owner)
      n_categorias.times do |i|
        cat = create(:category, user: owner, name: "Cat#{i}", icon: "food")
        lancamentos_por_categoria.times do
          create(:transaction, user: owner, account: conta, category: cat,
                 amount: 10.00, transaction_type: "debit", occurred_on: "2026-06-10")
        end
      end
    end

    it "não dispara query por categoria" do
      poucas = create(:user)
      muitas = create(:user)
      seed(poucas, 2)
      seed(muitas, 12)

      q_poucas = count_queries do
        get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers_for(poucas)
      end
      q_muitas = count_queries do
        get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers_for(muitas)
      end

      expect(response).to have_http_status(:ok)
      expect(q_muitas.size).to eq(q_poucas.size),
        "6x mais categorias disparou #{q_muitas.size - q_poucas.size} queries a mais — " \
        "#{q_poucas.size} para 2 categorias, #{q_muitas.size} para 12"
    end

    # `count` e `category_icon` não tinham asserção nenhuma até aqui: a
    # agregação podia devolvê-los errados sem a suíte perceber.
    it "conta os lançamentos de cada categoria" do
      owner = create(:user)
      seed(owner, 2, lancamentos_por_categoria: 3)

      get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers_for(owner)
      linhas = JSON.parse(response.body)["by_category"]

      expect(linhas.size).to eq(2)
      expect(linhas.map { |l| l["count"] }).to all(eq(3))
      expect(linhas.map { |l| l["category_icon"] }).to all(eq("food"))
      expect(linhas.map { |l| l["total"].to_f }).to all(be_within(0.01).of(30.00))
    end

    it "conta os lançamentos sem categoria" do
      owner = create(:user)
      conta = create(:account, user: owner)
      2.times do
        create(:transaction, user: owner, account: conta, category: nil,
               amount: 25.00, transaction_type: "debit", occurred_on: "2026-06-10")
      end

      get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers_for(owner)
      sem_cat = JSON.parse(response.body)["by_category"].find { |l| l["category_name"] == "Sem categoria" }

      expect(sem_cat["count"]).to eq(2)
      expect(sem_cat["category_id"]).to be_nil
      expect(sem_cat["category_icon"]).to be_nil
    end

    it "ordena as categorias da maior para a menor despesa" do
      owner = create(:user)
      conta = create(:account, user: owner)
      { "Pouco" => 10.00, "Muito" => 900.00, "Medio" => 100.00 }.each do |nome, valor|
        cat = create(:category, user: owner, name: nome, icon: "food")
        create(:transaction, user: owner, account: conta, category: cat,
               amount: valor, transaction_type: "debit", occurred_on: "2026-06-10")
      end

      get "/api/v1/reports/monthly?year=2026&month=6", headers: auth_headers_for(owner)
      nomes = JSON.parse(response.body)["by_category"].map { |l| l["category_name"] }

      expect(nomes).to eq(%w[Muito Medio Pouco])
    end
  end

  describe "GET /api/v1/reports/natureza_split" do
    let(:fixo)               { create(:category, :fixo, user: user, name: "Aluguel") }
    let(:cartao_parcelamento) { create(:category, :cartao_parcelamento, user: user, name: "Cartão") }
    let(:variavel)           { create(:category, :variavel, user: user, name: "Lazer") }

    before do
      create(:transaction, user: user, amount: 600.00, transaction_type: "debit",
             occurred_on: "2026-06-05", category: fixo)
      create(:transaction, user: user, amount: 300.00, transaction_type: "debit",
             occurred_on: "2026-06-10", category: cartao_parcelamento)
      create(:transaction, user: user, amount: 100.00, transaction_type: "debit",
             occurred_on: "2026-06-15", category: variavel)
      # credit — should not count
      create(:transaction, user: user, amount: 5000.00, transaction_type: "credit",
             occurred_on: "2026-06-05", category: fixo)
      # uncategorized — should be excluded from the total
      create(:transaction, user: user, amount: 50.00, transaction_type: "debit",
             occurred_on: "2026-06-20", category: nil)
      # different month — should NOT appear
      create(:transaction, user: user, amount: 999.00, transaction_type: "debit",
             occurred_on: "2026-05-20", category: fixo)
    end

    it "returns 401 without token" do
      get "/api/v1/reports/natureza_split?year=2026&month=6"
      expect(response).to have_http_status(:unauthorized)
    end

    it "groups debit totals by category natureza" do
      get "/api/v1/reports/natureza_split?year=2026&month=6", headers: auth_headers
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)

      expect(json["year"]).to eq(2026)
      expect(json["month"]).to eq(6)
      expect(json["total"].to_f).to be_within(0.01).of(1000.00)

      by_natureza = json["by_natureza"].index_by { |r| r["natureza"] }
      expect(by_natureza["fixo"]["total"].to_f).to be_within(0.01).of(600.00)
      expect(by_natureza["cartao_parcelamento"]["total"].to_f).to be_within(0.01).of(300.00)
      expect(by_natureza["variavel"]["total"].to_f).to be_within(0.01).of(100.00)
    end

    it "percentages sum to approximately 100" do
      get "/api/v1/reports/natureza_split?year=2026&month=6", headers: auth_headers
      json = JSON.parse(response.body)
      total_pct = json["by_natureza"].sum { |r| r["pct"].to_f }
      expect(total_pct).to be_within(0.2).of(100.0)
    end

    it "excludes credits and other months" do
      get "/api/v1/reports/natureza_split?year=2026&month=6", headers: auth_headers
      json = JSON.parse(response.body)
      by_natureza = json["by_natureza"].index_by { |r| r["natureza"] }
      expect(by_natureza["fixo"]["total"].to_f).to be_within(0.01).of(600.00)
    end

    it "excludes uncategorized transactions from the total" do
      get "/api/v1/reports/natureza_split?year=2026&month=6", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["total"].to_f).to be_within(0.01).of(1000.00)
    end

    it "filters by member_id" do
      member = create(:member, user: user)
      create(:transaction, user: user, amount: 200.00, transaction_type: "debit",
             occurred_on: "2026-06-12", category: fixo, member: member)

      get "/api/v1/reports/natureza_split?year=2026&month=6&member_id=#{member.id}", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["total"].to_f).to be_within(0.01).of(200.00)
    end

    it "does not include other users' transactions" do
      other = create(:user)
      other_cat = create(:category, :fixo, user: other)
      create(:transaction, user: other, amount: 9999.00, transaction_type: "debit",
             occurred_on: "2026-06-01", category: other_cat)

      get "/api/v1/reports/natureza_split?year=2026&month=6", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["total"].to_f).to be_within(0.01).of(1000.00)
    end
  end

  describe "GET /api/v1/reports/reimbursement_coverage" do
    let(:income)  { create(:category, :income, user: user, name: "Reembolso Bradesco") }
    let(:expense) { create(:category, user: user, name: "Terapia Pedro", reimbursed_by_category: income) }
    let(:unlinked) { create(:category, user: user, name: "Mercado") }

    def debit_in(cat:, amount:, on:)
      create(:transaction, user: user, category: cat, amount: amount,
             transaction_type: "debit", occurred_on: on)
    end

    def credit_in(cat:, amount:, on:)
      create(:transaction, user: user, category: cat, amount: amount,
             transaction_type: "credit", occurred_on: on)
    end

    it "returns 401 without token" do
      get "/api/v1/reports/reimbursement_coverage?year=2026&month=7"
      expect(response).to have_http_status(:unauthorized)
    end

    it "only returns expense categories with a reimbursement link" do
      debit_in(cat: expense, amount: 400, on: "2026-07-05")
      debit_in(cat: unlinked, amount: 200, on: "2026-07-05")

      get "/api/v1/reports/reimbursement_coverage?year=2026&month=7", headers: auth_headers
      json = JSON.parse(response.body)
      names = json["categories"].map { |c| c["category_name"] }
      expect(names).to include("Terapia Pedro")
      expect(names).not_to include("Mercado")
    end

    it "filters by category_id" do
      other_income = create(:category, :income, user: user, name: "Outro reembolso")
      other_expense = create(:category, user: user, name: "Fisio", reimbursed_by_category: other_income)
      debit_in(cat: expense, amount: 400, on: "2026-07-05")
      debit_in(cat: other_expense, amount: 200, on: "2026-07-05")

      get "/api/v1/reports/reimbursement_coverage?year=2026&month=7&category_id=#{expense.id}", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["categories"].length).to eq(1)
      expect(json["categories"].first["category_name"]).to eq("Terapia Pedro")
    end

    it "does not include other users' categories" do
      other = create(:user)
      other_income = create(:category, :income, user: other)
      create(:category, user: other, reimbursed_by_category: other_income, name: "Categoria de outro usuário")

      get "/api/v1/reports/reimbursement_coverage?year=2026&month=7", headers: auth_headers
      json = JSON.parse(response.body)
      names = json["categories"].map { |c| c["category_name"] }
      expect(names).not_to include("Categoria de outro usuário")
    end

    it "returns correct payload with 6 months of history and a sustained drop" do
      (3..6).each do |i|
        d = Date.new(2026, 7, 1).prev_month(i)
        debit_in(cat: expense, amount: 100, on: d.strftime("%Y-%m-05"))
        credit_in(cat: income, amount: 80, on: d.strftime("%Y-%m-05"))
      end
      (1..2).each do |i|
        d = Date.new(2026, 7, 1).prev_month(i)
        debit_in(cat: expense, amount: 100, on: d.strftime("%Y-%m-05"))
        credit_in(cat: income, amount: 30, on: d.strftime("%Y-%m-05"))
      end
      debit_in(cat: expense, amount: 100, on: "2026-07-05")
      credit_in(cat: income, amount: 30, on: "2026-07-05")

      get "/api/v1/reports/reimbursement_coverage?year=2026&month=7", headers: auth_headers
      json = JSON.parse(response.body)
      row = json["categories"].find { |c| c["category_name"] == "Terapia Pedro" }

      expect(row["reimbursed_by_category_name"]).to eq("Reembolso Bradesco")
      expect(row["spent"].to_f).to be_within(0.01).of(100.0)
      expect(row["reimbursed"].to_f).to be_within(0.01).of(30.0)
      expect(row["coverage_pct"].to_f).to be_within(0.1).of(30.0)
      expect(row["historical_avg_pct"].to_f).to be_within(0.1).of(63.3)
      expect(row["alert"]).to be true
    end
  end

  describe "GET /api/v1/reports/reimbursement_coverage — custo por categoria" do
    # Cada categoria custava duas queries por mês da janela histórica, mais o
    # nome da categoria de reembolso: o endpoint ficava mais caro a cada
    # vínculo que o usuário configura.
    def seed_vinculo(owner, quantos)
      conta = create(:account, user: owner)
      quantos.times do |i|
        receita = create(:category, :income, user: owner, name: "Reemb#{i}")
        despesa = create(:category, user: owner, name: "Desp#{i}", icon: "health",
                         reimbursed_by_category: receita)
        # histórico em todos os meses da janela, senão o cálculo pula meses
        # sem gasto e o custo real fica escondido
        (0..6).each do |back|
          d = Date.new(2026, 7, 15).prev_month(back)
          create(:transaction, user: owner, account: conta, category: despesa,
                 transaction_type: "debit", amount: 100.00, occurred_on: d)
          create(:transaction, user: owner, account: conta, category: receita,
                 transaction_type: "credit", amount: 80.00, occurred_on: d)
        end
      end
    end

    it "não dispara query por categoria vinculada" do
      poucas = create(:user)
      muitas = create(:user)
      seed_vinculo(poucas, 1)
      seed_vinculo(muitas, 6)

      q_poucas = count_queries do
        get "/api/v1/reports/reimbursement_coverage?year=2026&month=7", headers: auth_headers_for(poucas)
      end
      q_muitas = count_queries do
        get "/api/v1/reports/reimbursement_coverage?year=2026&month=7", headers: auth_headers_for(muitas)
      end

      expect(response).to have_http_status(:ok)
      expect(q_muitas.size).to eq(q_poucas.size),
        "6x mais vínculos disparou #{q_muitas.size - q_poucas.size} queries a mais — " \
        "#{q_poucas.size} para 1 vínculo, #{q_muitas.size} para 6"
    end

    it "mantém o cálculo correto com vários vínculos" do
      owner = create(:user)
      seed_vinculo(owner, 3)

      get "/api/v1/reports/reimbursement_coverage?year=2026&month=7", headers: auth_headers_for(owner)
      linhas = JSON.parse(response.body)["categories"]

      expect(linhas.size).to eq(3)
      expect(linhas.map { |l| l["spent"].to_f }).to all(be_within(0.01).of(100.0))
      expect(linhas.map { |l| l["reimbursed"].to_f }).to all(be_within(0.01).of(80.0))
      expect(linhas.map { |l| l["coverage_pct"].to_f }).to all(be_within(0.1).of(80.0))
      expect(linhas.map { |l| l["historical_avg_pct"].to_f }).to all(be_within(0.1).of(80.0))
      expect(linhas.map { |l| l["months_considered"] }).to all(eq(6))
      expect(linhas.map { |l| l["alert"] }).to all(be false)
    end
  end

  describe "GET /api/v1/reports/debt_ranking" do
    it "returns 401 without token" do
      get "/api/v1/reports/debt_ranking"
      expect(response).to have_http_status(:unauthorized)
    end

    it "returns cards ranked by cost and matches the real Itaú invoice figures" do
      create(:account, :with_debt_data, user: user)

      get "/api/v1/reports/debt_ranking", headers: auth_headers
      json = JSON.parse(response.body)
      row = json["cards"].first

      expect(row["saldo_fatura_atual"].to_f).to eq(9603.90)
      expect(row["saldo_projetado_proximo_mes"].to_f).to be_within(1.0).of(10_780.76)
    end

    it "does not include other users' cards" do
      other = create(:user)
      create(:account, :with_debt_data, user: other, name: "Cartão de outro usuário")

      get "/api/v1/reports/debt_ranking", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["cards"]).to be_empty
    end
  end

  describe "GET /api/v1/reports/net_worth" do
    before do
      create(:account, user: user, balance: 3000.00)
      create(:account, user: user, balance: 1500.50)
      create(:investment, user: user, quantity: 100, average_price: 150.00)  # cost = 15000
      create(:investment, :fii, user: user, quantity: 50, average_price: 200.00)  # cost = 10000
    end

    it "returns 401 without token" do
      get "/api/v1/reports/net_worth"
      expect(response).to have_http_status(:unauthorized)
    end

    it "returns net worth combining accounts + investments" do
      get "/api/v1/reports/net_worth", headers: auth_headers
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json["accounts_total"].to_f).to be_within(0.01).of(4500.50)
      expect(json["investments_cost"].to_f).to be_within(0.01).of(25000.00)
      expect(json["net_worth"].to_f).to be_within(0.01).of(29500.50)
    end

    it "includes accounts list" do
      get "/api/v1/reports/net_worth", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["accounts"]).to be_an(Array)
      expect(json["accounts"].length).to eq(2)
    end

    it "lists only the accounts counted in accounts_total (C-12)" do
      create(:account, user: user, balance: 700.00, active: false)

      get "/api/v1/reports/net_worth", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["accounts"].sum { |a| a["balance"] }).to be_within(0.01).of(json["accounts_total"].to_f)
    end

    it "leaves out accounts whose opening balance date is in the future (C-4a)" do
      create(:account, user: user, opening_balance: 900.00, opening_balance_on: Date.current + 1)

      get "/api/v1/reports/net_worth", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["accounts_total"].to_f).to be_within(0.01).of(4500.50)
    end

    it "includes investments grouped by type" do
      get "/api/v1/reports/net_worth", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["investments_by_type"]).to be_an(Array)
    end

    it "does not create a snapshot as a side effect" do
      expect {
        get "/api/v1/reports/net_worth", headers: auth_headers
      }.not_to change { NetWorthSnapshot.where(user: user).count }
    end

    # Regressão FIN-002: o endpoint somava a venda em vez de subtrair, então o
    # mesmo usuário via um patrimônio aqui e outro na tela de portfólio.
    context "with a sell operation" do
      before do
        create(:investment, user: user, ticker: "PETR4", quantity: 20, average_price: 50.00)
        create(:investment, :sell, user: user, ticker: "PETR4", quantity: 5, average_price: 100.00)
      end

      it "subtracts the sell from investments_cost" do
        get "/api/v1/reports/net_worth", headers: auth_headers
        json = JSON.parse(response.body)
        expect(json["investments_cost"].to_f).to be_within(0.01).of(25500.00) # 25000 + 1000 - 500
        expect(json["net_worth"].to_f).to be_within(0.01).of(30000.50)
      end

      it "subtracts the sell inside its own investment_type group" do
        get "/api/v1/reports/net_worth", headers: auth_headers
        json = JSON.parse(response.body)
        stock = json["investments_by_type"].find { |r| r["investment_type"] == "stock" }
        expect(stock["total_cost"].to_f).to be_within(0.01).of(15500.00) # 15000 + 1000 - 500
      end

      # ARCH-003: este endpoint e o snapshot persistido reimplementavam a mesma
      # fórmula, e o FIN-002 é a prova de que isso divergia na prática. Agora os
      # dois chamam NetWorthSnapshotService.compute; este teste é o que impede a
      # duplicação de voltar, porque falha se alguém recalcular a soma aqui em
      # vez de reusar o service. Usa igualdade exata, não be_within: o objetivo
      # é que as duas camadas produzam o MESMO número, não números parecidos.
      it "reports the same totals as the persisted snapshot" do
        get "/api/v1/reports/net_worth", headers: auth_headers
        json = JSON.parse(response.body)
        snapshot = NetWorthSnapshotService.call(user)

        expect(json["accounts_total"].to_f).to eq(snapshot.accounts_total.to_f)
        expect(json["investments_cost"].to_f).to eq(snapshot.investments_cost.to_f)
        expect(json["net_worth"].to_f).to eq(snapshot.net_worth.to_f)
      end
    end
  end

  describe "GET /api/v1/reports/net_worth_history" do
    it "returns 401 without token" do
      get "/api/v1/reports/net_worth_history"
      expect(response).to have_http_status(:unauthorized)
    end

    it "returns snapshots ordered chronologically" do
      create(:net_worth_snapshot, user: user, year: 2026, month: 5, net_worth: 1000)
      create(:net_worth_snapshot, user: user, year: 2026, month: 3, net_worth: 800)
      create(:net_worth_snapshot, user: user, year: 2026, month: 4, net_worth: 900)

      get "/api/v1/reports/net_worth_history", headers: auth_headers
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json["points"].map { |p| p["month"] }).to eq([ 3, 4, 5 ])
      expect(json["points"].last["net_worth"].to_f).to be_within(0.01).of(1000.0)
    end

    it "filters to the last N months when a period is given" do
      base = Date.current.beginning_of_month
      (0..5).each do |i|
        d = base.prev_month(i)
        create(:net_worth_snapshot, user: user, year: d.year, month: d.month, net_worth: 100 * i)
      end

      get "/api/v1/reports/net_worth_history?period=3m", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["points"].length).to eq(3)
    end

    it "does not include other users' snapshots" do
      other = create(:user)
      create(:net_worth_snapshot, user: other)

      get "/api/v1/reports/net_worth_history", headers: auth_headers
      json = JSON.parse(response.body)
      expect(json["points"]).to be_empty
    end
  end

  describe "audit logging" do
    it "creates an EXPORT_DATA audit log on monthly report" do
      create(:transaction, user: user, amount: 100, transaction_type: "debit", occurred_on: Date.current)

      expect {
        get "/api/v1/reports/monthly", headers: auth_headers
      }.to change { AuditLog.where(event_type: "EXPORT_DATA", status: "success").count }.by(1)

      log = AuditLog.last
      expect(log.user_id).to eq(user.id)
      expect(log.event_type).to eq("EXPORT_DATA")
      expect(log.status).to eq("success")
      expect(log.record_count).to be > 0
    end

    it "creates an EXPORT_DATA audit log on natureza_split report" do
      fixo = create(:category, :fixo, user: user)
      create(:transaction, user: user, amount: 100, transaction_type: "debit",
             occurred_on: Date.current, category: fixo)

      expect {
        get "/api/v1/reports/natureza_split", headers: auth_headers
      }.to change { AuditLog.where(event_type: "EXPORT_DATA", status: "success").count }.by(1)

      log = AuditLog.last
      expect(log.user_id).to eq(user.id)
      expect(log.event_type).to eq("EXPORT_DATA")
    end

    it "creates an EXPORT_DATA audit log on reimbursement_coverage report" do
      income  = create(:category, :income, user: user, name: "Reembolso")
      expense = create(:category, user: user, name: "Terapia", reimbursed_by_category: income)
      create(:transaction, user: user, amount: 400, transaction_type: "debit",
             occurred_on: Date.current, category: expense)

      expect {
        get "/api/v1/reports/reimbursement_coverage", headers: auth_headers
      }.to change { AuditLog.where(event_type: "EXPORT_DATA", status: "success").count }.by(1)
    end

    it "creates an EXPORT_DATA audit log on debt_ranking report" do
      create(:account, :credit_card, :with_debt_data, user: user)

      expect {
        get "/api/v1/reports/debt_ranking", headers: auth_headers
      }.to change { AuditLog.where(event_type: "EXPORT_DATA", status: "success").count }.by(1)
    end

    it "creates an EXPORT_DATA audit log on net_worth report" do
      create(:account, user: user, balance: 1000)

      expect {
        get "/api/v1/reports/net_worth", headers: auth_headers
      }.to change { AuditLog.where(event_type: "EXPORT_DATA", status: "success").count }.by(1)
    end

    it "creates an EXPORT_DATA audit log on net_worth_history report" do
      create(:net_worth_snapshot, user: user)

      expect {
        get "/api/v1/reports/net_worth_history", headers: auth_headers
      }.to change { AuditLog.where(event_type: "EXPORT_DATA", status: "success").count }.by(1)
    end
  end
end
