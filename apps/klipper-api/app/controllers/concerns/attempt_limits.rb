# SEC-005. O IP pode ser o de um proxy, comum a vários usuários; por isso o
# limite conta por usuário quando a requisição o identifica.
module AttemptLimits
  private

  def too_many_attempts
    render json: { error: "Muitas tentativas. Tente novamente mais tarde." }, status: :too_many_requests
  end
end
