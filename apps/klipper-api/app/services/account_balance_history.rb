class AccountBalanceHistory
  class InvalidCursor < ArgumentError
  end

  def initialize(account, from:, to:, per_page: nil, cursor: nil)
    @account = account
    @from = from
    @to = to
    @per_page = per_page
    @cursor = cursor
  end

  def call
    scope = transactions
    balance = opening_balance
    closing = opening_balance + scope.reorder(nil).ledger_total
    if @cursor.present?
      date, id = decode_cursor
      balance += scope.where("occurred_on < :date OR (occurred_on = :date AND id <= :id)", date: date, id: id).reorder(nil).ledger_total
      scope = scope.where("occurred_on > :date OR (occurred_on = :date AND id > :id)", date: date, id: id)
    end

    rows = @per_page ? scope.limit(@per_page + 1).to_a : scope.to_a
    has_next = @per_page && rows.length > @per_page
    rows = rows.first(@per_page) if @per_page
    page_opening_balance = balance
    entries = rows.map do |transaction|
      balance += transaction.ledger_delta
      entry(transaction, balance)
    end
    next_cursor = "#{rows.last.occurred_on}:#{rows.last.id}" if has_next
    { opening_balance: opening_balance, closing_balance: closing, page_opening_balance: page_opening_balance, entries: entries, next_cursor: next_cursor }
  end

  private

  def decode_cursor
    raise InvalidCursor unless @cursor.is_a?(String)

    date, id = @cursor.split(":", 2)
    raise InvalidCursor unless id&.match?(/\A[1-9]\d*\z/) && id.to_i <= 9_223_372_036_854_775_807

    date = Date.iso8601(date)
    raise InvalidCursor unless date.between?(@from, @to)

    [ date, id.to_i ]
  rescue Date::Error
    raise InvalidCursor
  end

  def opening_balance
    @opening_balance ||= @account.balance_at(@from - 1.day) || @account.opening_balance
  end

  def transactions
    @account.transactions.booked.kept
      .where(occurred_on: [ @from, @account.opening_balance_on ].max..@to)
      .order(:occurred_on, :id)
  end

  def entry(transaction, balance)
    {
      id: transaction.id,
      occurred_on: transaction.occurred_on,
      description: transaction.description,
      delta: transaction.ledger_delta,
      balance: balance
    }
  end
end
