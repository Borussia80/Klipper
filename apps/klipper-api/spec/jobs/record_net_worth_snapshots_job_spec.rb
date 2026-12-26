require "rails_helper"

RSpec.describe RecordNetWorthSnapshotsJob, type: :job do
  it "records a snapshot for every user" do
    first = create(:user)
    second = create(:user)
    create(:account, user: first, balance: 100)
    create(:account, user: second, balance: 200)

    described_class.perform_now

    expect(first.net_worth_snapshots.find_by(year: Date.current.year, month: Date.current.month).net_worth.to_f).to eq(100.0)
    expect(second.net_worth_snapshots.find_by(year: Date.current.year, month: Date.current.month).net_worth.to_f).to eq(200.0)
  end

  it "continua registrando os outros usuários quando um snapshot falha" do
    first = create(:user)
    failing = create(:user)
    last = create(:user)
    create(:account, user: first, balance: 100)
    create(:account, user: last, balance: 200)

    allow(NetWorthSnapshotService).to receive(:call).and_wrap_original do |original, user, **kwargs|
      raise ActiveRecord::RecordNotUnique if user == failing

      original.call(user, **kwargs)
    end
    allow(Rails.logger).to receive(:error)

    expect { described_class.perform_now }.not_to raise_error

    expect(first.net_worth_snapshots.find_by(year: Date.current.year, month: Date.current.month)).to be_present
    expect(last.net_worth_snapshots.find_by(year: Date.current.year, month: Date.current.month)).to be_present
    expect(Rails.logger).to have_received(:error).with(include("#{failing.id}"))
  end

  it "registra a classe do erro, sem a mensagem do banco, que pode trazer saldos" do
    user = create(:user)
    allow(NetWorthSnapshotService).to receive(:call)
      .and_raise(ActiveRecord::NotNullViolation, "DETAIL: Failing row contains (1, 98765.43)")
    allow(Rails.logger).to receive(:error)

    described_class.perform_now

    expect(Rails.logger).to have_received(:error)
      .with(a_string_including(user.id.to_s, "ActiveRecord::NotNullViolation").and(satisfy { |text| text.exclude?("98765") }))
  end

  it "registra a origem no Klipper quando o erro começa dentro do Active Record" do
    create(:user)
    library = Gem.loaded_specs.fetch("activerecord").full_gem_path
    error = ActiveRecord::NotNullViolation.new("valor fictício")
    error.set_backtrace([
      "#{library}/lib/active_record/connection_adapters/postgresql_adapter.rb:100",
      "#{Rails.root}/app/services/net_worth_snapshot_service.rb:25"
    ])
    allow(NetWorthSnapshotService).to receive(:call).and_raise(error)
    allow(Rails.logger).to receive(:error)

    described_class.perform_now

    expect(Rails.logger).to have_received(:error)
      .with(a_string_including("ActiveRecord::NotNullViolation", "app/services/net_worth_snapshot_service.rb:25"))
  end

  it "registra a primeira linha disponível quando o erro só tem linhas de biblioteca" do
    create(:user)
    error = ActiveRecord::NotNullViolation.new("valor fictício")
    error.set_backtrace([ "/gems/activerecord/lib/adapter.rb:100", "/gems/activerecord/lib/base.rb:5" ])
    allow(NetWorthSnapshotService).to receive(:call).and_raise(error)
    allow(Rails.logger).to receive(:error)

    described_class.perform_now

    expect(Rails.logger).to have_received(:error).with(end_with("ActiveRecord::NotNullViolation em /gems/activerecord/lib/adapter.rb:100"))
  end

  it "registra só a classe quando o erro não tem backtrace" do
    create(:user)
    error = ActiveRecord::NotNullViolation.new("valor fictício")
    error.set_backtrace([])
    allow(NetWorthSnapshotService).to receive(:call).and_raise(error)
    allow(Rails.logger).to receive(:error)

    described_class.perform_now

    expect(Rails.logger).to have_received(:error).with(end_with("ActiveRecord::NotNullViolation"))
  end
end
