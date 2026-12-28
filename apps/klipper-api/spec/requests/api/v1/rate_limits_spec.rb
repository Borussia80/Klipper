require "rails_helper"

# SEC-005. sign_in, sign_up e o pedido de redefinição são do Rack::Attack (auth_spec.rb).
RSpec.describe "Limite de tentativas", type: :request do
  let(:user) { create(:user, password: "secret123", password_confirmation: "secret123") }
  let(:other) { create(:user, password: "secret123", password_confirmation: "secret123") }

  def expect_limited
    expect(response).to have_http_status(:too_many_requests)
    expect(json_response[:error]).to eq("Muitas tentativas. Tente novamente mais tarde.")
  end

  describe "senha atual (troca de senha, troca de e-mail e exclusão da conta)" do
    def change_password(who, current: "errada", ip: "203.0.113.1")
      post "/api/v1/users/password", headers: auth_headers_for(who), env: { "REMOTE_ADDR" => ip },
        params: { current_password: current, password: "nova-senha1", password_confirmation: "nova-senha1" }.to_json
    end

    def change_email(who, current: "errada")
      patch "/api/v1/users/me", headers: auth_headers_for(who), params: { email: "novo@example.com", current_password: current }.to_json
    end

    def delete_account(who, current: "errada")
      delete "/api/v1/users/me", headers: auth_headers_for(who), params: { current_password: current }.to_json
    end

    it "soma as três operações no mesmo limite e recusa a sexta, mesmo com a senha certa" do
      2.times { change_password(user) }
      2.times { change_email(user) }
      delete_account(user)
      expect(response).to have_http_status(:unprocessable_content)

      change_password(user, current: "secret123")
      expect_limited
      change_email(user, current: "secret123")
      expect_limited
      delete_account(user, current: "secret123")
      expect_limited
      expect(user.reload.authenticate("secret123")).to be_truthy
      expect(user.email).not_to eq("novo@example.com")
    end

    it "conta por usuário: trocar de IP não zera, e outro usuário no mesmo IP não é afetado" do
      5.times { |i| change_password(user, ip: "203.0.113.#{i + 1}") }

      change_password(user, ip: "203.0.113.99")
      expect_limited
      change_password(other)
      expect(response).to have_http_status(:unprocessable_content)
    end

    it "libera depois de 15 minutos, e insistir durante o bloqueio não estende o prazo" do
      freeze_time
      5.times { change_password(user) }
      travel 14.minutes
      change_password(user)
      expect_limited
      travel 61.seconds
      change_password(user, current: "secret123")
      expect(response).to have_http_status(:ok)
    end

    it "vale também para formulário, query e caminho com .json" do
      headers = auth_headers_for(user).except("Content-Type")
      2.times { post "/api/v1/users/password", headers: headers, params: { current_password: "errada" } }
      2.times { post "/api/v1/users/password?current_password=errada", headers: headers }
      post "/api/v1/users/password.json", headers: headers, params: { current_password: "errada" }
      expect(response).to have_http_status(:unprocessable_content)

      post "/api/v1/users/password.json", headers: headers, params: { current_password: "secret123" }
      expect_limited
    end

    it "não conta nem bloqueia a edição do nome" do
      6.times { change_password(user) }

      patch "/api/v1/users/me", headers: auth_headers_for(user), params: { name: "Nome Novo", email: user.email }.to_json
      expect(response).to have_http_status(:ok)
    end

    it "não gasta tentativas do usuário sem autenticação" do
      6.times { post "/api/v1/users/password", params: { current_password: "errada" } }
      expect(response).to have_http_status(:unauthorized)

      change_password(user, current: "secret123")
      expect(response).to have_http_status(:ok)
    end
  end

  describe "POST /api/v1/auth/refresh" do
    before { freeze_time }

    def refresh(token)
      post "/api/v1/auth/refresh", headers: { "Cookie" => "klipper_refresh=#{token}" }
    end

    def refresh_token(who) = JwtService.encode_refresh(user_id: who.id, token_version: who.token_version)

    it "limita por sessão de usuário, sem afetar outro usuário no mesmo IP" do
      30.times { refresh(refresh_token(user)) }
      expect(response).to have_http_status(:ok)

      refresh(refresh_token(user))
      expect_limited
      refresh(refresh_token(other))
      expect(response).to have_http_status(:ok)
    end

    it "limita tokens inválidos por IP, sem bloquear quem tem sessão válida nem gastar o limite dela" do
      revoked = refresh_token(user)
      user.increment!(:token_version)
      30.times { refresh("invalido") }
      expect(response).to have_http_status(:unauthorized)

      refresh("invalido")
      expect_limited
      31.times { refresh(revoked) }
      expect_limited
      refresh(refresh_token(user))
      expect(response).to have_http_status(:ok)
    end
  end

  describe "PATCH /api/v1/password_resets" do
    before { freeze_time }

    def reset(token, password: "nova-senha1")
      patch "/api/v1/password_resets", params: { token: token, password: password, password_confirmation: password }, as: :json
    end

    it "limita links inválidos por IP nas duas rotas, sem bloquear um link válido" do
      19.times { |i| reset("invalido-#{i}") }
      patch "/api/v1/password_resets/invalido", params: { password: "nova-senha1", password_confirmation: "nova-senha1" }, as: :json
      expect(response).to have_http_status(:unprocessable_content)

      reset("invalido")
      expect_limited
      reset(user.generate_token_for(:password_reset))
      expect(response).to have_http_status(:ok)
    end

    it "limita as tentativas com o mesmo link válido" do
      token = user.generate_token_for(:password_reset)
      20.times { reset(token, password: "x") }
      expect(response).to have_http_status(:unprocessable_content)

      reset(token)
      expect_limited
      expect(user.reload.authenticate("secret123")).to be_truthy
    end
  end
end
