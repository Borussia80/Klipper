# Fora da requisição, para que nem o tempo de resposta nem uma falha do SMTP revelem se a conta existe.
# O token nasce aqui: como argumento do job, apareceria no log.
class PasswordResetEmailJob < ApplicationJob
  self.log_arguments = false
  discard_on ActiveJob::DeserializationError # a conta foi removida depois do pedido

  def perform(user, password_salt)
    return unless user.password_salt == password_salt # a senha mudou depois do pedido

    UserMailer.password_reset(user, user.generate_token_for(:password_reset)).deliver_now
  rescue StandardError => e
    # Sem e.message: a resposta do SMTP pode trazer o destinatário (SEC-007).
    Rails.logger.error("Falha ao enviar o e-mail de redefinição de senha: #{e.class}")
  end
end
