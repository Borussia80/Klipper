require "rails_helper"

RSpec.describe "Api::V1::PasswordResets", type: :request do
  include ActiveJob::TestHelper

  let(:user) { create(:user, email: "roberto@example.com", password: "secret123", password_confirmation: "secret123") }

  describe "POST /api/v1/password_resets" do
    it "sends a reset e-mail when the address exists" do
      expect { perform_enqueued_jobs { post "/api/v1/password_resets", params: { email: user.email } } }
        .to change { ActionMailer::Base.deliveries.count }.by(1)

      expect(response).to have_http_status(:ok)
      mail = ActionMailer::Base.deliveries.last
      expect(mail.to).to eq([ user.email ])
      expect(mail.body.encoded).to match(%r{/redefinir-senha#token=\S+})
    end

    it "returns the same generic message and sends no e-mail for an unknown address" do
      user # ensure a user exists, just not the one we're requesting

      expect { perform_enqueued_jobs { post "/api/v1/password_resets", params: { email: "nobody@example.com" } } }
        .not_to change { ActionMailer::Base.deliveries.count }

      expect(response).to have_http_status(:ok)
      expect(json_response[:message]).to eq("Se o e-mail existir, enviaremos um link de redefinição.")
    end

    # O envio dentro da requisição revelaria a conta pelo tempo de resposta.
    it "responds before contacting the mail server" do
      expect { post "/api/v1/password_resets", params: { email: user.email } }
        .not_to change { ActionMailer::Base.deliveries.count }

      expect(response).to have_http_status(:ok)
      expect { perform_enqueued_jobs }.to change { ActionMailer::Base.deliveries.count }.by(1)
    end

    # O link emitido depois da troca seria válido, embora o pedido seja anterior a ela.
    it "drops a pending e-mail when the password changes before the delivery" do
      post "/api/v1/password_resets", params: { email: user.email }
      user.update!(password: "changed-meanwhile", password_confirmation: "changed-meanwhile")

      expect { perform_enqueued_jobs }.not_to change { ActionMailer::Base.deliveries.count }
    end

    it "still delivers a pending e-mail after a logout, which does not change the password" do
      post "/api/v1/password_resets", params: { email: user.email }
      user.increment!(:token_version)

      expect { perform_enqueued_jobs }.to change { ActionMailer::Base.deliveries.count }.by(1)
    end

    it "drops a pending e-mail when the account is deleted before the delivery" do
      post "/api/v1/password_resets", params: { email: user.email }
      user.destroy!

      log = capture_log do
        expect { perform_enqueued_jobs }.not_to change { ActionMailer::Base.deliveries.count }
      end
      expect(log).to include("Discarded PasswordResetEmailJob")
      expect(log).not_to include(user.email)
    end

    it "answers existing and unknown addresses alike when the delivery fails, logging only the error class" do
      allow_any_instance_of(Mail::TestMailer).to receive(:deliver!)
        .and_raise(Net::SMTPFatalError, "550 5.1.1 <#{user.email}> recusado")
      allow(Rails.application).to receive(:env_config).and_wrap_original do |original|
        original.call.merge("action_dispatch.show_exceptions" => :all, "action_dispatch.show_detailed_exceptions" => false)
      end

      answers = nil
      log = capture_log do
        answers = [ user.email, "nobody@example.com" ].map do |email|
          perform_enqueued_jobs { post "/api/v1/password_resets", params: { email: email }, as: :json }
          [ response.status, response.body, response.headers.keys.sort ]
        end
      end

      expect(answers.first).to eq(answers.last)
      expect(answers.first.first).to eq(200)
      expect(log).to include("Falha ao enviar o e-mail de redefinição de senha: Net::SMTPFatalError")
      expect(log).not_to match(/#{user.email}|recusado|token=|eyJ/)
      expect(log).not_to include(user.password_salt)
    end

    it "keeps the limit of 20 requests per minute from the same IP" do
      freeze_time do
        20.times { post "/api/v1/password_resets", params: { email: "nobody@example.com" } }
        expect(response).to have_http_status(:ok)

        post "/api/v1/password_resets", params: { email: "nobody@example.com" }
        expect(response).to have_http_status(:too_many_requests)
      end
    end
  end

  describe "PATCH /api/v1/password_resets" do
    it "resets the password and revokes existing tokens when the token is valid" do
      token = user.generate_token_for(:password_reset)

      expect {
        patch "/api/v1/password_resets",
          params: { token: token, password: "newpass456", password_confirmation: "newpass456" }
      }.to change { user.reload.token_version }.by(1)

      expect(response).to have_http_status(:ok)
      expect(user.reload.authenticate("newpass456")).to be_truthy
    end

    it "returns 422 for a garbage token" do
      patch "/api/v1/password_resets",
        params: { token: "not-a-real-token", password: "newpass456", password_confirmation: "newpass456" }

      expect(response).to have_http_status(:unprocessable_content)
      expect(json_response[:error]).to match(/inválido ou expirado/)
    end

    it "returns 422 once the token has expired" do
      token = user.generate_token_for(:password_reset)

      travel 31.minutes do
        patch "/api/v1/password_resets",
          params: { token: token, password: "newpass456", password_confirmation: "newpass456" }
      end

      expect(response).to have_http_status(:unprocessable_content)
      expect(user.reload.authenticate("newpass456")).to be_falsey
    end

    it "returns 422 with validation errors when the confirmation doesn't match" do
      token = user.generate_token_for(:password_reset)

      patch "/api/v1/password_resets",
        params: { token: token, password: "newpass456", password_confirmation: "somethingelse" }

      expect(response).to have_http_status(:unprocessable_content)
      expect(json_response[:errors]).to be_present
    end

    it "invalidates the token once it has been used" do
      token = user.generate_token_for(:password_reset)

      patch "/api/v1/password_resets",
        params: { token: token, password: "newpass456", password_confirmation: "newpass456" }

      patch "/api/v1/password_resets",
        params: { token: token, password: "anotherpass789", password_confirmation: "anotherpass789" }

      expect(response).to have_http_status(:unprocessable_content)
      expect(user.reload.authenticate("newpass456")).to be_truthy
    end

    it "returns 422 when the token is missing or is not text" do
      [ {}, { token: nil }, { token: "" }, { token: { a: 1 } }, { token: [ "x" ] } ].each do |body|
        patch "/api/v1/password_resets", params: body.merge(password: "newpass456", password_confirmation: "newpass456"), as: :json

        expect(response).to have_http_status(:unprocessable_content), body.inspect
        expect(json_response[:error]).to match(/inválido ou expirado/)
      end
    end

    it "ignores a token sent in the query string, which servers and proxies log" do
      token = user.generate_token_for(:password_reset)

      patch "/api/v1/password_resets?token=#{token}", params: { password: "newpass456", password_confirmation: "newpass456" }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(user.reload.authenticate("newpass456")).to be_falsey
    end

    it "ignores a password sent in the query string" do
      token = user.generate_token_for(:password_reset)

      patch "/api/v1/password_resets?password=newpass456&password_confirmation=newpass456", params: { token: token }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(user.reload.authenticate("newpass456")).to be_falsey
    end

    it "rejects an empty password and keeps the token usable" do
      token = user.generate_token_for(:password_reset)

      expect { patch "/api/v1/password_resets", params: { token: token, password: "", password_confirmation: "" } }
        .not_to change { user.reload.token_version }

      expect(response).to have_http_status(:unprocessable_content)
      expect(User.find_by_token_for(:password_reset, token)).to eq(user)
    end

    # Uma gravação só: se a troca da senha persistir, a revogação das sessões também persistiu.
    it "changes the password and revokes the sessions in a single write" do
      token = user.generate_token_for(:password_reset)

      writes = capture_sql { patch "/api/v1/password_resets", params: { token: token, password: "newpass456", password_confirmation: "newpass456" } }
        .grep(/\AUPDATE "users"/)

      expect(writes.size).to eq(1)
      expect(writes.first).to include('"password_digest"', '"token_version"')
    end

    it "keeps the token out of the log" do
      token = user.generate_token_for(:password_reset)

      log = capture_log(level: :debug) do
        patch "/api/v1/password_resets", params: { token: token, password: "newpass456", password_confirmation: "newpass456" }, as: :json
      end

      expect(response).to have_http_status(:ok)
      expect(log).to include("PasswordResetsController#update", "Completed 200")
      expect(log).not_to include(token)
    end
  end

  # Rota antiga, com o token no caminho: só para a transição (critério de remoção no ROADMAP).
  it "still accepts the token in the path during the transition" do
    token = user.generate_token_for(:password_reset)

    patch "/api/v1/password_resets/#{token}", params: { password: "newpass456", password_confirmation: "newpass456" }

    expect(response).to have_http_status(:ok)
    expect(user.reload.authenticate("newpass456")).to be_truthy
  end

  describe "simultaneous use of the same token" do
    self.use_transactional_tests = false

    after { User.where(email: "roberto@example.com").destroy_all }

    # A linha do usuário fica travada até as duas requisições esperarem por ela:
    # as duas já passaram por tudo o que não depende da trava.
    it "changes the password only once" do
      token = user.generate_token_for(:password_reset)
      statuses = {}
      threads = []

      User.transaction do
        User.lock.find(user.id)
        threads = %w[primeira-senha segunda-senha].map do |password|
          Thread.new do
            session = ActionDispatch::Integration::Session.new(Rails.application)
            statuses[password] = session.patch("/api/v1/password_resets",
              params: { token: token, password: password, password_confirmation: password })
          end
        end
        wait_until_blocked(2)
      end
      threads.each(&:join)

      expect(statuses.values).to contain_exactly(200, 422)
      expect { user.reload }.to change(user, :token_version).by(1)
      expect(user.authenticate(statuses.key(200))).to be_truthy
    end

    def wait_until_blocked(count)
      connection = User.connection
      sql = "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'"
      Timeout.timeout(10) do
        loop do
          connection.execute("SELECT pg_stat_clear_snapshot()") # dentro da transação, a visão fica congelada
          break if connection.select_value(sql) == count
          sleep 0.01
        end
      end
    end
  end

  def capture_sql(&block)
    statements = []
    ActiveSupport::Notifications.subscribed(->(*, payload) { statements << payload[:sql] }, "sql.active_record", &block)
    statements
  end

  def capture_log(level: :info)
    io = StringIO.new
    capture = ActiveSupport::Logger.new(io, level: level)
    Rails.logger.broadcast_to(capture)
    yield
    io.string
  ensure
    Rails.logger.stop_broadcasting_to(capture)
  end
end
