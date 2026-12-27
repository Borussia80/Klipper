class UserMailer < ApplicationMailer
  def password_reset(user, token)
    @user = user
    # No fragmento (#), o token fica no navegador: não vai para o servidor do frontend.
    @reset_url = "#{frontend_base_url}/redefinir-senha#token=#{token}"
    mail(to: user.email, subject: "Redefinição de senha - Klipper")
  end

  private

  def frontend_base_url
    ENV.fetch("CORS_ORIGINS", "http://localhost:3000").split(",").first
  end
end
