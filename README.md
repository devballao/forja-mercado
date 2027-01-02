# forja-mercado

Coletor de preços do Path of Exile 2 para a Forja de build. Uso pessoal, sem fins comerciais.

A cada hora, o GitHub Actions lê a [API oficial de câmbio da GGG](https://www.pathofexile.com/developer/docs/reference#currencyexchange), calcula o preço de cada item em Orbes Exaltados e grava o resultado no branch `dados`.

- `coletor.mjs`: baixa e calcula. Sem dependências e sem senha.
- `ninja.mjs`: preço pedido de itens únicos e tábuas, pela [API pública de economia do poe.ninja](https://poe.ninja/docs/api), uma vez por hora.
- `nomes.json`: nome de cada item em inglês e português.
- `teste.mjs`: testes, com `node teste.mjs`.

Arquivos do branch `dados`: `agora.json` (preço atual, volume e variação), `hist-<liga>.json` (7 dias por hora e fechamento diário) e `estado.json` (memória do coletor).

Os dados são históricos: a hora em andamento nunca aparece. Cobre só o que é negociado no Currency Exchange, não equipamentos raros.

Este projeto não é afiliado à Grinding Gear Games nem endossado por ela.
