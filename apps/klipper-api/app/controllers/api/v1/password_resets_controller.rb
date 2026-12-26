module Api
  module V1
    class PasswordResetsController < ActionController::API
      def create
        user = User.find_by(email: params[:email]&.downcase)
        PasswordResetEmailJob.perform_later(user, user.password_salt) if user

        # Always the same response, whether or not the e-mail exists, to avoid
        # leaking which addresses are registered.
        render json: { message: "Se o e-mail existir, enviaremos um link de redefinição." }, status: :ok
      end

      def update
        # Só o corpo e, na rota antiga, o caminho: `params` também aceitaria token e senha na query.
        body = request.request_parameters
        token = request.path_parameters[:token] || body[:token]
        user = changed = nil
        # A trava faz a segunda de duas requisições simultâneas validar o token já com a senha nova.
        User.transaction do
          user = User.lock.find_by_token_for(:password_reset, token.to_s)
          # `presence`: o has_secure_password ignora senha vazia e o update passaria sem trocar nada.
          changed = user&.update(password: body[:password].presence, password_confirmation: body[:password_confirmation],
            token_version: user.token_version + 1)
        end

        if user.nil?
          render json: { error: "Link inválido ou expirado" }, status: :unprocessable_entity
        elsif changed
          render json: { message: "Senha redefinida com sucesso" }, status: :ok
        else
          render json: { errors: user.errors.full_messages }, status: :unprocessable_entity
        end
      end
    end
  end
end
