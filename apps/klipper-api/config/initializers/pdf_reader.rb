require "pdf/reader"

# A descrição extraída do PDF identifica o lançamento na deduplicação (BankImport::ExternalId).
# O pdf-reader 2.17 passou a preservar os espaços escritos no PDF; até a 2.16 eles eram descartados
# e deduzidos pela distância entre as letras. Mantém essa leitura, da qual dependem os lançamentos
# já importados e o reconhecimento dos layouts do Itaú.
PDF::Reader::PageTextReceiver.prepend(Module.new do
  def runs(...)
    @characters.reject! { |run| run.text == " " }
    super
  end
end)
