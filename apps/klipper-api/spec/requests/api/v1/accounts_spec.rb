require "rails_helper"

RSpec.describe "Accounts API", type: :request do
  let(:user) { create(:user) }
  let(:headers) { auth_headers_for(user) }

  describe "GET /api/v1/accounts" do
    let!(:accounts) { create_list(:account, 3, user: user) }
    let!(:inactive)  { create(:account, :inactive, user: user) }

    it "returns only active accounts for current user" do
      get "/api/v1/accounts", headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response.length).to eq(3)
    end

    it "returns 401 without token" do
      get "/api/v1/accounts"
      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe "GET /api/v1/accounts/:id" do
    let(:account) { create(:account, user: user) }

    it "returns the account" do
      get "/api/v1/accounts/#{account.id}", headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response[:id]).to eq(account.id)
    end

    it "returns 404 for another user's account" do
      other_account = create(:account, user: create(:user))
      get "/api/v1/accounts/#{other_account.id}", headers: headers

      expect(response).to have_http_status(:not_found)
    end
  end

  describe "POST /api/v1/accounts" do
    let(:valid_params) do
      { name: "Conta Nubank", institution: "Nubank", account_type: "checking", currency: "BRL" }
    end

    it "creates an account" do
      post "/api/v1/accounts", params: valid_params.to_json, headers: headers

      expect(response).to have_http_status(:created)
      expect(json_response[:name]).to eq("Conta Nubank")
    end

    it "returns errors for invalid params" do
      post "/api/v1/accounts", params: { name: "" }.to_json, headers: headers

      expect(response).to have_http_status(:unprocessable_content)
      expect(json_response[:errors]).to be_present
    end
  end

  describe "GET /api/v1/accounts/:id/balance-history" do
    it "returns calculated balance and excludes planned transactions" do
      account = create(:account, user: user, opening_balance: 100, opening_balance_on: "2026-10-01")
      create(:transaction, user: user, account: account, amount: 25, transaction_type: "debit", occurred_on: "2026-10-02")
      create(:transaction, user: user, account: account, amount: 99, status: "previsto", occurred_on: "2026-10-03")

      get "/api/v1/accounts/#{account.id}/balance-history?from=2026-10-01&to=2026-10-03", headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response[:closing_balance].to_d).to eq(75)
      expect(json_response[:entries].length).to eq(1)
    end
  end

  describe "paginated balance history" do
    it "preserves full-period balances, including movements sharing the same date" do
      account = create(:account, user: user, opening_balance: 100, opening_balance_on: "2026-10-01")
      first = create(:transaction, user: user, account: account, amount: 10, transaction_type: "credit", occurred_on: "2026-10-02")
      second = create(:transaction, user: user, account: account, amount: 30, transaction_type: "debit", occurred_on: "2026-10-02")
      path = "/api/v1/accounts/#{account.id}/balance-history"
      params = { from: "2026-10-01", to: "2026-10-03", per_page: 1 }

      get path, params: params, headers: headers
      expect(response).to have_http_status(:ok)
      expect(json_response[:entries].map { |entry| entry[:id] }).to eq([ first.id ])
      expect(json_response[:closing_balance].to_d).to eq(80)
      cursor = json_response[:next_cursor]

      get path, params: params.merge(cursor: cursor), headers: headers
      expect(response).to have_http_status(:ok)
      expect(json_response[:entries].map { |entry| entry[:id] }).to eq([ second.id ])
      expect(json_response[:entries].first[:balance].to_d).to eq(80)
      expect(json_response[:opening_balance].to_d).to eq(100)
      expect(json_response[:next_cursor]).to be_nil

      get path, params: params.merge(cursor: "bad"), headers: headers
      expect(response).to have_http_status(:bad_request)
    end
  end

  describe "PATCH /api/v1/accounts/:id" do
    let(:account) { create(:account, user: user, name: "Old Name") }

    it "updates the account" do
      patch "/api/v1/accounts/#{account.id}",
        params: { name: "New Name" }.to_json, headers: headers

      expect(response).to have_http_status(:ok)
      expect(json_response[:name]).to eq("New Name")
    end

    it "corrects the opening balance, deriving the balance and keeping its date and saved snapshots" do
      account = create(:account, user: user, opening_balance: 150_050, opening_balance_on: Date.current - 30)
      create(:transaction, user: user, account: account, amount: 100, transaction_type: "debit", occurred_on: Date.current)
      snapshot = NetWorthSnapshotService.call(user, at: Date.current.prev_month)

      expect {
        patch "/api/v1/accounts/#{account.id}", params: { opening_balance: "1500.50" }.to_json, headers: headers
      }.not_to change { snapshot.reload.attributes }

      expect(json_response).to include(opening_balance: "1500.5", balance: "1400.5",
        opening_balance_on: (Date.current - 30).iso8601)
    end
  end

  describe "DELETE /api/v1/accounts/:id" do
    let(:account) { create(:account, user: user) }

    it "soft-deletes the account" do
      delete "/api/v1/accounts/#{account.id}", headers: headers

      expect(response).to have_http_status(:no_content)
      expect(account.reload.active).to be(false)
    end
  end
end
