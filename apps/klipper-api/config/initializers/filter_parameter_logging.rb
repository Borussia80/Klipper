# Be sure to restart your server when you modify this file.

# Configure parameters to be partially matched (e.g. passw matches password) and filtered from the log file.
# Use this to limit dissemination of sensitive information.
# See the ActiveSupport::ParameterFilter documentation for supported notations and behaviors.
Rails.application.config.filter_parameters += [
  :passw, :email, :secret, :token, :_key, :crypt, :salt, :certificate, :otp, :ssn, :cvv, :cvc,
  # Dados pessoais e financeiros (SEC-007). Ids, datas, tipos e status ficam visíveis para diagnóstico.
  :name, :cpf, :description, :notes, :institution, :ticker,
  :amount, /balance\z/, :net_worth, :accounts_total, :investments_cost, /\A(?!saldo_atualizado_em\z).*saldo/im, :pagamento_minimo, :juros, :iof, :price, :quantity,
  /\Afile\z/, # o nome do arquivo de extrato pode identificar a pessoa
  :rows, # linhas do extrato em imports/confirm (UX-10)
  /\Aq\z/ # busca de abas com o frontend antigo; o atual usa o cabeçalho X-Search
]
