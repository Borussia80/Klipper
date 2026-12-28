require "pdf/reader"

# A descrição extraída do PDF identifica o lançamento na deduplicação (BankImport::ExternalId).
# Mantém duas leituras das versões anteriores do pdf-reader, das quais dependem os lançamentos já
# importados e o reconhecimento dos layouts:
# - até a 2.16, os espaços escritos no PDF eram descartados e deduzidos pela distância entre as letras;
# - até a 2.17, o espaçamento entre palavras valia para todo espaço, não só para o código 32.
PDF::Reader::PageTextReceiver.prepend(Module.new do
  def runs(...)
    @characters.reject! { |run| run.text == " " }
    super
  end

  private

  def word_space?(glyph_code)
    @state.current_font.to_utf8(glyph_code) == " "
  end
end)
