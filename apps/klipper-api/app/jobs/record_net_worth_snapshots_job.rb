class RecordNetWorthSnapshotsJob < ApplicationJob
  queue_as :default

  def perform(at = Date.current)
    User.find_each do |user|
      NetWorthSnapshotService.call(user, at: at)
    rescue StandardError => e
      # Sem e.message: o erro do PostgreSQL pode trazer os valores da linha (SEC-007).
      trace = e.backtrace.to_a
      origin = Rails.backtrace_cleaner.clean(trace).first || trace.first
      Rails.logger.error("Falha ao registrar snapshot patrimonial do usuário #{user.id}: #{[ e.class, origin ].compact.join(" em ")}")
    end
  end
end
