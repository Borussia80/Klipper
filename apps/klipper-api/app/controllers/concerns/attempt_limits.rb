# SEC-005. O IP pode ser o de um proxy, comum a vários usuários; por isso o
# limite conta por usuário quando a requisição o identifica.
module AttemptLimits
  extend ActiveSupport::Concern

  class_methods do
    # Login, cadastro e pedido de redefinição dividem o mesmo limite.
    def limit_auth_attempts_by_ip(only:)
      rate_limit to: 20, within: 1.minute, scope: "auth", with: :too_many_attempts, only: only
    end
  end

  private

  def too_many_attempts
    render json: { error: "Muitas tentativas. Tente novamente mais tarde." }, status: :too_many_requests
  end
end
