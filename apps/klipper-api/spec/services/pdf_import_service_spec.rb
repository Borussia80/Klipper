require "rails_helper"

RSpec.describe PdfImportService do
  let(:user) { create(:user) }
  let(:account) { create(:account, user: user) }
  let(:service) { described_class.new(user, account_id: account.id) }

  describe "#preview" do
    def stub_pdf_rows(rows)
      fake_page = Struct.new(:text).new("texto qualquer")
      allow(PDF::Reader).to receive(:new).and_return(instance_double(PDF::Reader, pages: [ fake_page ]))
      PdfAdapters::BaseAdapter
      adapter_class = class_double("PdfAdapters::ItauExtratoAdapter", adapter_key: "itau_extrato").as_stubbed_const
      allow(PdfAdapters::Registry).to receive(:detect).and_return(adapter_class)
      allow(adapter_class).to receive(:new).and_return(
        instance_double(adapter_class, parse: PdfAdapters::ParseResult.new(rows:, warnings: []))
      )
    end

    def pdf_with(content, encoding: "/WinAnsiEncoding")
      objects = [
        "<</Type/Catalog/Pages 2 0 R>>",
        "<</Type/Pages/Kids[3 0 R]/Count 1>>",
        "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
        "<</Length #{content.bytesize}>>\nstream\n#{content}\nendstream",
        "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding#{encoding}>>"
      ]
      pdf = +"%PDF-1.4\n"
      offsets = objects.each.with_index(1).map do |object, number|
        pdf.bytesize.tap { pdf << "#{number} 0 obj\n#{object}\nendobj\n" }
      end
      xref = pdf.bytesize
      pdf << "xref\n0 6\n0000000000 65535 f \n" << offsets.map { |offset| format("%010d 00000 n \n", offset) }.join
      pdf << "trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n#{xref}\n%%EOF"
    end

    def parsed_row(description:, amount:, occurred_on: Date.new(2026, 6, 25))
      PdfAdapters::Registry # Row mora em base_adapter.rb; o Registry carrega os adapters na ordem certa
      PdfAdapters::Row.new(
        occurred_on:, description:, amount: BigDecimal(amount), installment_number: nil, installment_total: nil,
        page: 1, raw_line: "", metadata: {}
      )
    end

    it "suggests paired own transfers from the file and another existing account with one existing-row query" do
      user.update!(own_names: [ "Jose Teste Da Silva" ], own_cpf_mask: "123.456")
      other_account = create(:account, user: user)
      create(:transaction, user: user, account: other_account, description: "PIX recebido Jose Teste Da Silva 123.456",
             amount: 500, transaction_type: "credit", occurred_on: Date.new(2026, 6, 25))
      stub_pdf_rows([ parsed_row(description: "PIX TRANSF Jose Teste Da Silva", amount: "-500.00") ])

      queries = count_queries { @preview_result = service.preview(StringIO.new("fake")) }

      expect(@preview_result.rows.first[:own_transfer]).to eq(state: "paired", counterpart: "existing")
      expect(queries.grep(/FROM "transactions"/).size).to eq(1)
    end

    it "leva o layout reconhecido e os lançamentos criados do preview ao resultado do confirm (UX-10)" do
      stub_pdf_rows([ parsed_row(description: "COMPRA FICTICIA", amount: "-10.00") ])

      result = service.confirm(service.preview(StringIO.new("fake")).rows)

      expect(result.source).to eq("itau_extrato")
      expect(result.transaction_ids).to eq(user.transactions.ids)
    end

    it "keeps own_transfer nil and preserves the preview when no identity is registered" do
      stub_pdf_rows([ parsed_row(description: "PIX TRANSF Jose Teste Da Silva", amount: "-500.00") ])

      result = service.preview(StringIO.new("fake"))

      expect(result.rows.first[:own_transfer]).to be_nil
    end

    it "retorna erro sem levantar exceção quando o PDF está corrompido/ilegível" do
      allow(PDF::Reader).to receive(:new).and_raise(PDF::Reader::MalformedPDFError, "não é PDF")

      result = service.preview(StringIO.new("não é um pdf de verdade"))

      expect(result.error?).to eq(true)
      expect(result.error).to match(/corrompido|ilegível/i)
    end

    it "retorna erro quando o PDF é válido mas o layout não é reconhecido por nenhum adapter" do
      fake_page = Struct.new(:text).new("um texto qualquer, sem nenhum marcador conhecido")
      fake_reader = instance_double(PDF::Reader, pages: [ fake_page ])
      allow(PDF::Reader).to receive(:new).and_return(fake_reader)

      result = service.preview(StringIO.new("qualquer coisa"))

      expect(result.error?).to eq(true)
      expect(result.error).to match(/não reconhecido/i)
      expect(result.rows).to eq([])
    end

    it "mantém a descrição que identifica lançamentos já importados quando o PDF traz espaços estreitos" do
      # Tc negativo aproxima as letras, como nos extratos em que a descrição chega colada
      rows = [ [ 760, "ag\\352ncia:0001 conta:12345-6" ], [ 740, "02/12/2025", "PIX TRANSF FULANO TESTE", "-220,60" ] ]
      content = rows.map do |y, *cells|
        cells.zip([ 30, 100, 400 ]).map { |text, x| "BT /F1 8 Tf -0.8 Tc #{x} #{y} Td (#{text}) Tj ET" }
      end.join("\n")

      result = service.preview(StringIO.new(pdf_with(content)))

      expect(result.adapter).to eq("itau_extrato")
      expect(result.rows.map { |row| row[:description] }).to eq([ "PIXTRANSFFULANOTESTE" ])
    end

    it "extrai e serializa lançamentos do extrato Itaú real" do
      with_pdf_fixture("itau_extrato.pdf") do |path|
        result = service.preview(File.open(path, "rb"))

        expect(result.error?).to eq(false)
        expect(result.adapter).to eq("itau_extrato")
        expect(result.rows).not_to be_empty

        row = result.rows.first
        expect(row[:occurred_on]).to match(/\A\d{4}-\d{2}-\d{2}\z/)
        expect(row[:amount]).to be_a(String)
        expect(row[:description]).to be_a(String)
        expect(row[:token]).to be_a(String)
      end
    end

    it "extrai e serializa lançamentos da fatura Itaú real" do
      with_pdf_fixture("itau_fatura.pdf") do |path|
        result = service.preview(File.open(path, "rb"))

        expect(result.error?).to eq(false)
        expect(result.adapter).to eq("itau_fatura")
        expect(result.rows).not_to be_empty
        expect(result.rows.first[:metadata]).to be_a(Hash)
      end
    end

    it "mantém a descrição quando o PDF alarga os espaços e os grava com um código próprio" do
      # Fontes embutidas podem gravar o espaço com código diferente de 32; Tw é o espaçamento entre palavras
      encoding = "<</Type/Encoding/BaseEncoding/WinAnsiEncoding/Differences[1/space]>>"
      rows = [ [ 760, "ag\\352ncia:0001conta:12345-6" ], [ 740, "02/12/2025", "PIX TRANSF FULANO TESTE", "-220,60" ] ]
      content = rows.map do |y, *cells|
        cells.zip([ 30, 100, 400 ]).map { |text, x| "BT /F1 8 Tf -0.8 Tc 1.5 Tw #{x} #{y} Td (#{text.tr(" ", "\u0001")}) Tj ET" }
      end.join("\n")

      result = service.preview(StringIO.new(pdf_with(content, encoding:)))

      expect(result.rows.map { |row| row[:description] }).to eq([ "PIX TRANSF FULANO TESTE" ])
    end

    it "retorna erro sem levantar exceção quando o parsing do adapter encontra uma data inválida" do
      fake_page = Struct.new(:text).new("texto qualquer")
      fake_reader = instance_double(PDF::Reader, pages: [ fake_page ])
      allow(PDF::Reader).to receive(:new).and_return(fake_reader)

      adapter_class = double("FakeAdapter", adapter_key: "fake_adapter")
      allow(PdfAdapters::Registry).to receive(:detect).and_return(adapter_class)
      allow(adapter_class).to receive(:new).and_raise(Date::Error, "invalid date")

      result = service.preview(StringIO.new("qualquer coisa"))

      expect(result.error?).to eq(true)
      expect(result.error).to match(/não foi possível interpretar/i)
    end

    it "sugere o member_id do portador cujo nome normalizado bate com o cardholder" do
      member = create(:member, user: user, name: "Clarea Ana Almeida")
      fake_page = Struct.new(:text).new("texto qualquer")
      fake_reader = instance_double(PDF::Reader, pages: [ fake_page ])
      allow(PDF::Reader).to receive(:new).and_return(fake_reader)

      PdfAdapters::BaseAdapter
      row = PdfAdapters::Row.new(
        occurred_on: Date.new(2026, 6, 25), description: "Loja X", amount: BigDecimal("-10.00"),
        installment_number: nil, installment_total: nil, page: 1, raw_line: "",
        metadata: { cardholder: "CLAREAANAALMEIDA (final 7445)" }
      )
      parse_result = PdfAdapters::ParseResult.new(rows: [ row ], warnings: [])
      adapter_class = class_double("PdfAdapters::ItauFaturaAdapter", adapter_key: "itau_fatura").as_stubbed_const
      allow(PdfAdapters::Registry).to receive(:detect).and_return(adapter_class)
      allow(adapter_class).to receive(:new).and_return(instance_double(adapter_class, parse: parse_result))

      result = service.preview(StringIO.new("qualquer coisa"))

      expect(result.rows.first[:suggested_member_id]).to eq(member.id)
    end

    it "SEC-21: rejeita PDF com mais de 500 páginas" do
      many_pages = Array.new(501) { Struct.new(:text).new("page text") }
      fake_reader = instance_double(PDF::Reader, pages: many_pages)
      allow(PDF::Reader).to receive(:new).and_return(fake_reader)

      result = service.preview(StringIO.new("fake"))

      expect(result.error?).to eq(true)
      expect(result.error).to match(/páginas|limite|500/i)
    end

    # CVE-2026-159134: cada formulário desenha o seguinte duas vezes, e o custo dobra por nível.
    # 15 níveis ficam abaixo do limite por página do pdf-reader, então só o tempo limite interrompe.
    it "interrompe a extração de texto de um PDF com formulários aninhados" do
      stub_const("#{described_class}::PDF_READ_TIMEOUT", 0.2)

      result = described_class.new(user).preview(StringIO.new(nested_forms_pdf(levels: 15)))

      expect(result.error).to eq("Tempo limite de leitura do PDF excedido")
    end

    def nested_forms_pdf(levels:)
      forms = (1..levels).map do |level|
        body, resources = level == levels ? [ "", "" ] : [ "/F Do /F Do", "/XObject << /F #{level + 4} 0 R >>" ]
        "<< /Type /XObject /Subtype /Form /BBox [0 0 9 9] /Resources << #{resources} >> /Length #{body.bytesize} >>\nstream\n#{body}\nendstream"
      end
      objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 9 9] /Contents #{levels + 4} 0 R /Resources << /XObject << /F 4 0 R >> >> >>",
        *forms,
        "<< /Length 5 >>\nstream\n/F Do\nendstream"
      ]
      pdf = +"%PDF-1.4\n"
      offsets = objects.each_with_index.map do |object, index|
        pdf.bytesize.tap { pdf << "#{index + 1} 0 obj\n#{object}\nendobj\n" }
      end
      xref = pdf.bytesize
      pdf << "xref\n0 #{objects.size + 1}\n0000000000 65535 f \n" << offsets.map { |offset| format("%010d 00000 n \n", offset) }.join
      pdf << "trailer\n<< /Size #{objects.size + 1} /Root 1 0 R >>\nstartxref\n#{xref}\n%%EOF\n"
    end

    it "SEC-21: aplica timeout na leitura do PDF e retorna erro claro" do
      allow(PDF::Reader).to receive(:new).and_raise(Timeout::Error, "execution expired")

      result = service.preview(StringIO.new("fake"))

      expect(result.error?).to eq(true)
      expect(result.error).to match(/tempo.*leitura|timeout/i)
    end

    it "sugere nil quando não há cardholder correspondente a nenhum portador" do
      fake_page = Struct.new(:text).new("texto qualquer")
      fake_reader = instance_double(PDF::Reader, pages: [ fake_page ])
      allow(PDF::Reader).to receive(:new).and_return(fake_reader)

      PdfAdapters::BaseAdapter
      row = PdfAdapters::Row.new(
        occurred_on: Date.new(2026, 6, 25), description: "Loja X", amount: BigDecimal("-10.00"),
        installment_number: nil, installment_total: nil, page: 1, raw_line: "",
        metadata: {}
      )
      parse_result = PdfAdapters::ParseResult.new(rows: [ row ], warnings: [])
      adapter_class = class_double("PdfAdapters::ItauFaturaAdapter", adapter_key: "itau_fatura").as_stubbed_const
      allow(PdfAdapters::Registry).to receive(:detect).and_return(adapter_class)
      allow(adapter_class).to receive(:new).and_return(instance_double(adapter_class, parse: parse_result))

      result = service.preview(StringIO.new("qualquer coisa"))

      expect(result.rows.first[:suggested_member_id]).to be_nil
    end
  end

  describe "#confirm" do
    it "persiste as linhas confirmadas como transações" do
      rows = [
        signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50"),
        signed_row(occurred_on: "2026-06-10", description: "LOJADOIS", amount: "-15.50")
      ]

      result = service.confirm(rows)

      expect(result.imported).to eq(2)
      expect(result.errors).to be_empty
      expect(user.transactions.count).to eq(2)
      expect(user.transactions.find_by(description: "JoaoEMaria").amount).to eq(BigDecimal("37.50"))
      expect(user.transactions.find_by(description: "JoaoEMaria").transaction_type).to eq("debit")
    end

    it "acumula erro por linha sem interromper as demais" do
      rows = [
        signed_row(occurred_on: "data-invalida", description: "RUIM", amount: "-10.00"),
        signed_row(occurred_on: "2026-06-10", description: "BOA", amount: "-15.50")
      ]

      result = service.confirm(rows)

      expect(result.imported).to eq(1)
      expect(result.errors.size).to eq(1)
      expect(user.transactions.count).to eq(1)
    end

    it "aceita installment_number/installment_total quando presentes" do
      rows = [
        signed_row(occurred_on: "2026-06-25", description: "PARCELADO", amount: "-100.00",
                   installment_number: 2, installment_total: 6)
      ]

      service.confirm(rows)

      tx = user.transactions.find_by(description: "PARCELADO")
      expect(tx.installment_number).to eq(2)
      expect(tx.installment_total).to eq(6)
    end

    it "não duplica quando a mesma linha é confirmada duas vezes" do
      rows = [
        signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50")
      ]

      service.confirm(rows)
      result = service.confirm(rows)

      expect(result.imported).to eq(0)
      expect(result.duplicates).to eq(1)
      expect(user.transactions.count).to eq(1)
    end

    it "reporta zero duplicatas na primeira confirmação" do
      rows = [ signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50") ]
      result = service.confirm(rows)
      expect(result.duplicates).to eq(0)
    end

    it "SEC-17: ignora um amount adulterado após o preview e persiste o valor assinado" do
      row = signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50")
      tampered = row.merge("amount" => "-999999.00")

      result = service.confirm([ tampered ])

      expect(result.imported).to eq(1)
      tx = user.transactions.find_by(description: "JoaoEMaria")
      expect(tx.amount).to eq(BigDecimal("37.50"))
    end

    it "SEC-17: ignora uma description adulterada após o preview e persiste o valor assinado" do
      row = signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50")
      tampered = row.merge("description" => "OUTRA COISA")

      result = service.confirm([ tampered ])

      expect(result.imported).to eq(1)
      expect(user.transactions.find_by(description: "JoaoEMaria")).to be_present
      expect(user.transactions.find_by(description: "OUTRA COISA")).to be_nil
    end

    it "SEC-17: ignora um occurred_on adulterado após o preview e persiste o valor assinado" do
      row = signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50")
      tampered = row.merge("occurred_on" => "2026-01-01")

      result = service.confirm([ tampered ])

      expect(result.imported).to eq(1)
      tx = user.transactions.find_by(description: "JoaoEMaria")
      expect(tx.occurred_on.iso8601).to eq("2026-06-25")
    end

    it "SEC-17: persiste os valores assinados no token, não os valores soltos reenviados no restante da row" do
      row = signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50")
      spoofed = row.merge("amount" => "-1.00", "description" => "FALSO")

      service.confirm([ spoofed ])

      tx = user.transactions.find_by(description: "JoaoEMaria")
      expect(tx).to be_present
      expect(tx.amount).to eq(BigDecimal("37.50"))
      expect(user.transactions.find_by(description: "FALSO")).to be_nil
    end

    it "SEC-17: acumula erro de linha quando o token está ausente, sem travar o lote" do
      rows = [
        { "occurred_on" => "2026-06-25", "description" => "SEM TOKEN", "amount" => "-10.00" },
        signed_row(occurred_on: "2026-06-10", description: "COM TOKEN", amount: "-15.50")
      ]

      result = service.confirm(rows)

      expect(result.imported).to eq(1)
      expect(result.errors.size).to eq(1)
      expect(user.transactions.find_by(description: "COM TOKEN")).to be_present
      expect(user.transactions.find_by(description: "SEM TOKEN")).to be_nil
    end

    it "SEC-17: em lote misto, processa as linhas com token válido e rejeita só a de token inválido" do
      valid_a = signed_row(occurred_on: "2026-06-25", description: "VALIDA A", amount: "-10.00")
      invalid_token = signed_row(occurred_on: "2026-06-25", description: "VALIDA B", amount: "-20.00")
                        .merge("token" => "token-forjado-invalido")
      valid_c = signed_row(occurred_on: "2026-06-25", description: "VALIDA C", amount: "-30.00")

      result = service.confirm([ valid_a, invalid_token, valid_c ])

      expect(result.imported).to eq(2)
      expect(result.errors.size).to eq(1)
      expect(user.transactions.count).to eq(2)
    end

    it "SEC-17: rejeita um token expirado" do
      row = signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50")

      result = travel(31.minutes) { service.confirm([ row ]) }

      expect(result.imported).to eq(0)
      expect(user.transactions.count).to eq(0)
    end

    it "SEC-23 (investigado e revertido): respeita o member_id escolhido pelo usuário na tela de confirmação" do
      chosen_member = create(:member, user: user, name: "Maria Clara")

      row = signed_row(occurred_on: "2026-06-25", description: "JoaoEMaria", amount: "-37.50")
      confirmed_by_user = row.merge("member_id" => chosen_member.id)

      result = service.confirm([ confirmed_by_user ])

      expect(result.imported).to eq(1)
      tx = user.transactions.find_by(description: "JoaoEMaria")
      expect(tx.member_id).to eq(chosen_member.id)
    end

    it "persists an explicitly selected transfer without adding kind to the signed token" do
      row = signed_row(occurred_on: "2026-06-25", description: "PIX TRANSF Jose Teste Da Silva", amount: "-500.00")

      service.confirm([ row.merge("kind" => "transfer") ])

      tx = user.transactions.find_by(description: "PIX TRANSF Jose Teste Da Silva")
      expect(tx).to have_attributes(kind: "transfer", category: nil)
    end

    it "ignores an unsupported client kind" do
      row = signed_row(occurred_on: "2026-06-25", description: "PIX TRANSF Jose Teste Da Silva", amount: "-500.00")

      service.confirm([ row.merge("kind" => "card_payment") ])

      expect(user.transactions.find_by(description: "PIX TRANSF Jose Teste Da Silva").kind).to eq("regular")
    end
  end
end
