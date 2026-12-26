# SEC-007: três logs do Rails gravam conteúdo que filter_parameters não alcança e
# não têm opção de configuração para omiti-lo. Os métodos do Rails substituídos aqui
# são internos; spec/requests/api/v1/log_filtering_spec.rb acusa se uma atualização os mudar.

# Exceção não tratada: classe e origem, sem a mensagem, que pode trazer valores do banco ou do corpo.
ActionDispatch::DebugExceptions.prepend(Module.new do
  private

  def compose_exception_message(wrapper)
    [ wrapper, *wrapper.wrapped_causes ].flat_map { |error| [ error.exception_class_name, *error.exception_trace ] }
  end
end)

# Corpo malformado: o Rails gravaria o corpo inteiro.
ActionDispatch::Request.prepend(Module.new do
  private

  def log_parse_error_once
    @parse_error_logged ||= logger&.debug("Error occurred while parsing request parameters")
  end
end)

# E-mail: o Rails gravaria a mensagem completa, com destinatário e link de redefinição.
ActiveSupport.on_load(:action_mailer) do
  ActionMailer::LogSubscriber.prepend(Module.new do
    def deliver(event)
      error = event.payload[:exception_object]
      status = if error then "Failed delivery of mail (#{error.class})"
      elsif event.payload[:perform_deliveries] then "Delivered mail"
      else "Skipped delivery of mail"
      end
      info { "#{status} #{event.payload[:message_id]} (#{event.duration.round(1)}ms)" }
    end
  end)
end
