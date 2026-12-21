require "rails_helper"

RSpec.describe AccountBalanceHistory do
  let(:user) { create(:user) }
  let(:account) { create(:account, user: user, opening_balance: 100, opening_balance_on: Date.new(2026, 10, 1)) }

  it "excludes pre-opening movements when the range starts earlier" do
    create(:transaction, user: user, account: account, amount: 90, occurred_on: Date.new(2026, 9, 30))
    create(:transaction, user: user, account: account, amount: 20, occurred_on: Date.new(2026, 10, 1))
    result = described_class.new(account, from: Date.new(2026, 9, 1), to: Date.new(2026, 10, 2)).call

    expect(result[:closing_balance]).to eq(80)
    expect(result[:entries].size).to eq(1)
    expect(result[:closing_balance]).to eq(account.balance_at(Date.new(2026, 10, 2)))
  end

  it "uses only effective entries and returns a running balance" do
    create(:transaction, user: user, account: account, amount: 20, transaction_type: "debit", occurred_on: Date.new(2026, 10, 2))
    create(:transaction, user: user, account: account, amount: 50, transaction_type: "credit", occurred_on: Date.new(2026, 10, 3))
    create(:transaction, user: user, account: account, amount: 999, status: "previsto", occurred_on: Date.new(2026, 10, 4))

    result = described_class.new(account, from: Date.new(2026, 10, 1), to: Date.new(2026, 10, 4)).call

    expect(result[:opening_balance]).to eq(100)
    expect(result[:closing_balance]).to eq(130)
    expect(result[:entries].map { |entry| entry[:balance] }).to eq([ 80, 130 ])
  end

  it "pages 10,000 movements without losing the opening, closing or running balance" do
    date = Date.new(2026, 10, 2)
    # Uma carga única mantém o teste de volume barato e determinístico.
    Transaction.insert_all!(Array.new(10_000) do |index|
      { user_id: user.id, account_id: account.id, description: "movimento #{index}",
        amount: BigDecimal("0.01"), transaction_type: index.even? ? "credit" : "debit",
        occurred_on: date }
    end)
    create(:transaction, user: user, account: account, amount: 999, status: "previsto", occurred_on: date)
    create(:transaction, user: user, account: account, amount: 999, deleted_at: Time.current, occurred_on: date)
    params = { from: Date.new(2026, 10, 1), to: date }
    baseline = described_class.new(account, **params).call
    page = described_class.new(account, **params, per_page: 200).call
    expect(page[:entries].size).to eq(200)
    expect(page[:opening_balance]).to eq(BigDecimal("100.00"))
    expect(page[:closing_balance]).to eq(BigDecimal("100.00"))
    expect(account.balance_at(date)).to eq(BigDecimal("100.00"))

    rows = page[:entries].dup
    while page[:next_cursor]
      page = described_class.new(account, **params, per_page: 200, cursor: page[:next_cursor]).call
      expect(page[:closing_balance]).to eq(baseline[:closing_balance])
      rows.concat(page[:entries])
    end
    expect(rows.size).to eq(10_000)
    expect(rows.map { |row| row[:id] }.uniq.size).to eq(10_000)
    expect(rows).to eq(baseline[:entries])
    expect(rows.last[:balance]).to eq(BigDecimal("100.00"))
  end
end
