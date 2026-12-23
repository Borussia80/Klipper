$stdout.sync = true
Rails.logger = Logger.new(IO::NULL); ActiveRecord::Base.logger = nil
fase, esperada, compat = ENV.fetch("FASE"), ENV.fetch("ESPERADA"), ENV["COMPAT"]
v = Gem.loaded_specs["pdf-reader"].version.to_s
puts "FASE #{fase} | pdf-reader carregado #{v} | correção #{compat ? 'sim' : 'não'}"
abort "versão inesperada" unless v == esperada
CAMPOS = %w[occurred_on description amount installment_number installment_total page metadata]
estado = "/tmp/estado.json"
ler = lambda do |svc, pdf|
  r = File.open(pdf, "rb") { |f| svc.preview(f) }
  r.error? ? [ r.error == "Layout de PDF não reconhecido" ? "sem_layout" : "erro_leitura", nil ] : [ r.adapter, r ]
end
campos = ->(r) { JSON.parse(JSON.generate(r.rows.map { |x| x.with_indifferent_access.slice(*CAMPOS) })) }
sobra = ->(a, b) { b = b.dup; a.reject { |x| (i = b.index(x)) && b.delete_at(i) } }
n = Hash.new(0)
if fase == "antes"
  user = User.create!(name: "Teste", email: "pr278@example.com", password: "Sintetico-278", password_confirmation: "Sintetico-278")
  salvo = Dir["#{ENV['VAL']}/pdf/*.pdf"].sort.map do |pdf|
    conta = user.accounts.create!(name: "Conta", institution: "Teste", account_type: "checking", balance: 0, currency: "BRL", active: true)
    svc = -> { PdfImportService.new(user, account_id: conta.id) }
    sit, r = ler.(svc.call, pdf); n[sit] += 1
    next({ pdf:, conta: conta.id, sit:, rows: [] }) unless r
    a = svc.call.confirm(r.rows); b = svc.call.confirm(r.rows)
    zeros = r.rows.count { |q| BigDecimal(q[:amount]).zero? }
    (a.errors + b.errors).each { |e| n[e.sub(/Linha \d+: /, "erro: ")] += 1 }
    ok = a.errors.size == zeros && b.errors.size == zeros && a.imported == r.rows.size - zeros && b.imported.zero? && b.duplicates == a.imported
    n[ok ? :idempotente : :FALHA] += 1; n[:lancamentos] += a.imported
    { pdf:, conta: conta.id, sit:, erros: a.errors.size, rows: campos.(r) }
  end
  File.write(estado, JSON.generate(salvo)); puts "resultado: #{n.to_h}"; exit!(1) if n[:FALHA] > 0
else
  user = User.find_by!(email: "pr278@example.com")
  JSON.parse(File.read(estado)).each do |x|
    ActiveRecord::Base.transaction do
      sit, r = ler.(PdfImportService.new(user, account_id: x["conta"]), x["pdf"])
      novo = r ? campos.(r) : []; velho = x["rows"]; perdidos = sobra.(velho, novo); extras = sobra.(novo, velho)
      imp = r && PdfImportService.new(user, account_id: x["conta"]).confirm(r.rows)
      nome = File.basename(x["pdf"], ".pdf")
      cls = if velho.empty? then novo.empty? ? :nada_lido_nas_duas : :passou_a_ler
            elsif perdidos.any? then :REGRESSAO
            elsif imp.errors.size != x['erros'] || imp.imported != extras.size || imp.duplicates != velho.size - x['erros'] then :DUPLICOU
            elsif extras.any? then :igual_com_lancamento_antes_perdido
            else :igual_e_idempotente end
      n[cls] += 1; n[:duplicatas_criadas] += perdidos.size.clamp(0, imp.imported) if imp && velho.any?
      puts "  #{cls} #{nome}: #{x['sit']}/#{velho.size} -> #{sit}/#{novo.size}, reimportação criou #{imp&.imported.to_i}" unless %i[igual_e_idempotente nada_lido_nas_duas].include?(cls)
      raise ActiveRecord::Rollback
    end
  end
  puts "resultado: #{n.to_h}"
  exit!(1) if compat && (n[:REGRESSAO] + n[:DUPLICOU]).positive?
end
