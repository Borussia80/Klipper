class RecordNetWorthSnapshotsJob < ApplicationJob
  queue_as :default

  def perform(at = Date.current)
    User.find_each do |user|
      NetWorthSnapshotService.call(user, at: at)
    rescue StandardError => e
      # Sem e.message: o erro do PostgreSQL pode trazer os valores da linha (SEC-007).
      Rails.logger.error("Falha ao registrar snapshot patrimonial do usuário #{user.id}: #{e.class} em #{e.backtrace&.first}")
    end
  end
end
