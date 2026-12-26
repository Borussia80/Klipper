require "active_support/core_ext/integer/time"
require_relative "../../lib/allowed_hosts"

Rails.application.configure do
  # Settings specified here will take precedence over those in config/application.rb.

  # Code is not reloaded between requests.
  config.enable_reloading = false

  # Eager load code on boot for better performance and memory savings (ignored by Rake tasks).
  config.eager_load = true

  # Full error reports are disabled.
  config.consider_all_requests_local = false

  # Cache assets for far-future expiry since they are all digest stamped.
  config.public_file_server.headers = { "cache-control" => "public, max-age=#{1.year.to_i}" }

  # Enable serving of images, stylesheets, and JavaScripts from an asset server.
  # config.asset_host = "http://assets.example.com"

  # Assume all access to the app is happening through a SSL-terminating reverse proxy.
  # config.assume_ssl = true

  # Force all access to the app over SSL, use Strict-Transport-Security, and use secure cookies.
  # Exceção: o perfil local pessoal (docker-compose.local.yml) roda atrás do
  # Caddy só em 127.0.0.1, sem TLS — force_ssl geraria 308 para https:// que
  # essa stack nunca serve. KLIPPER_LOCAL_PROFILE só existe nesse cenário;
  # em produção (Render) a env var não é definida e o redirect segue ativo.
  config.force_ssl = !ENV["KLIPPER_LOCAL_PROFILE"]

  # Skip http-to-https redirect for the health check endpoint — Render's prober hits
  # the container directly and doesn't set X-Forwarded-Proto like the edge proxy does.
  config.ssl_options = { redirect: { exclude: ->(request) { Api::V1::HealthController.excluded_from_ssl_redirect?(request) } } }

  # Log to STDOUT with the current request id as a default log tag.
  config.log_tags = [ :request_id ]
  config.logger   = ActiveSupport::TaggedLogging.logger(STDOUT)

  # Change to "debug" to log everything (including potentially personally-identifiable information!).
  config.log_level = ENV.fetch("RAILS_LOG_LEVEL", "info")

  # Prevent health checks from clogging up the logs.
  config.silence_healthcheck_path = "/up"

  # Don't log any deprecations.
  config.active_support.report_deprecations = false

  # Replace the default in-process memory cache store with a durable alternative.
  config.cache_store = :solid_cache_store

  # Only the password reset e-mail is enqueued today. :async needs no extra database role,
  # but keeps jobs in memory: a restart loses the pending ones and the person must ask again.
  config.active_job.queue_adapter = :async

  # Enable locale fallbacks for I18n (makes lookups for any locale fall back to
  # the I18n.default_locale when a translation cannot be found).
  config.i18n.fallbacks = true

  # Do not dump schema after migrations.
  config.active_record.dump_schema_after_migration = false

  # Only use :id for inspections in production.
  config.active_record.attributes_for_inspect = [ :id ]

  # Enable DNS rebinding protection and other `Host` header attacks.
  # Configure as a comma-separated allowlist in the hosting dashboard, e.g.
  # RAILS_ALLOWED_HOSTS="klipper-api.onrender.com,api.klipper.app".
  config.hosts = AllowedHosts.from_env(ENV.fetch("RAILS_ALLOWED_HOSTS", ""))

  # Render health checks hit the container host directly, so keep the health
  # endpoint reachable even when the public Host allowlist is strict.
  config.host_authorization = { exclude: ->(request) { Api::V1::HealthController.excluded_from_ssl_redirect?(request) } }

  # SMTP for transactional email (password reset). Credentials come from env vars
  # set in the hosting dashboard — never committed here.
  config.action_mailer.delivery_method = :smtp
  config.action_mailer.perform_deliveries = true
  config.action_mailer.raise_delivery_errors = true
  config.action_mailer.smtp_settings = {
    address:              ENV.fetch("SMTP_ADDRESS", nil),
    port:                 ENV.fetch("SMTP_PORT", 587).to_i,
    domain:               ENV.fetch("SMTP_DOMAIN", nil),
    user_name:            ENV.fetch("SMTP_USERNAME", nil),
    password:             ENV.fetch("SMTP_PASSWORD", nil),
    authentication:       :plain,
    enable_starttls_auto: true
  }
end
