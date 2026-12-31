# Especificação do Busca e Leva

O que o jogo é e quais regras ele segue. A ordem de construção está em [roadmap.md](roadmap.md).

Quando uma decisão mudar, altere este arquivo no mesmo commit do código. Os números marcados com 🎚️ são pontos de partida: ajuste depois de ver crianças jogando.

## 1. Visão

Busca e Leva é um jogo 3D de navegador em que um adulto trabalha com o próprio veículo em cidades reais do Brasil. O jogador escolhe entre fazer entregas de comida, de moto, e fazer corridas com passageiros, de carro. Os trabalhos chegam pelo celular, e o dinheiro ganho melhora os veículos. Quem só quer rever a cidade que conhece escolhe o Passeio, sem trabalho nenhum.

- **Público:** crianças de 6 a 10 anos.
- **Aparelhos:** computador, tablet e celular, com teclado ou toque.
- **Preço:** gratuito. Sem anúncio, cadastro, chat ou coleta de dados.
- **Endereço:** <https://buscaeleva.allisson.dev>, no Cloudflare Pages, que publica a `main` a cada merge. O arquivo `_headers` impede o Cloudflare de injetar o script de estatística dele na página.
- **Primeira cidade:** Campina Grande (PB), num quadrado de 5 km com o Açude Velho e o Centro. A segunda é João Pessoa (PB), em dois mapas, também de 5 km: o Centro e a Orla. As outras chegam por pull request.

### Princípios

1. **Ninguém perde.** Não há derrota, multa, dívida, conserto ou combustível. Errar custa, no máximo, uma gorjeta menor.
2. **Nada impróprio.** Sem violência, roubo, palavrão, bebida alcoólica, cigarro ou aposta. O jogador só dirige os próprios veículos.
3. **A cidade é reconhecível.** Ruas, construções, água, praças e árvores vêm de mapas reais, e os marcos são feitos à mão.
4. **Pouco texto.** Ícone, seta e cor explicam antes da frase.
5. **Sem marcas reais.** Lojas, lanchonetes e aplicativos não usam nome, logotipo nem desenho de empresa que existe. Os aplicativos do Celular se chamam só Entregas e Corridas.

## 2. Termos

| Termo | Significado |
|---|---|
| **Trabalho** | Serviço feito com um Veículo: Entrega ou Corrida |
| **Entrega** | Levar um Pedido, de moto |
| **Corrida** | Levar um Passageiro de carro até o destino. Não é disputa de velocidade |
| **Celular** | Onde o jogador recebe e aceita Ofertas, no aplicativo Entregas ou no Corridas |
| **Oferta** | Trabalho que o Celular mostra e o jogador ainda não aceitou |
| **Pedido** | Comida que sai de uma Lanchonete e vai até um Cliente |
| **Estrela** | Nota do Trabalho, de 1 a 3. Define a Gorjeta |
| **Gorjeta** | Dinheiro a mais que vem das Estrelas |
| **Melhoria** | Mudança comprada para um Veículo: velocidade, espaço ou cor |
| **Garagem** | Tela para melhorar o Veículo em uso |
| **Passeio** | Andar pela Cidade sem nenhum Trabalho, por escolha do jogador no início |
| **Alfinete** | Lugar que o jogador escolhe no mapa, durante o Passeio, para as setas o levarem até lá |
| **Marco** | Lugar conhecido da Cidade, representado para ser reconhecido |
| **Lote inventado** | Casa ou loja fictícia onde o mapa real não tem prédio |

O glossário completo, com os termos a evitar, fica em [GLOSSARY.md](../GLOSSARY.md).

## 3. Regras do jogo

### 3.1 Ciclo

1. O jogador escolhe o tipo de Trabalho, Entregas ou Corridas, se é dia ou noite, e a cidade. A terceira escolha é o Passeio, que não segue este ciclo (3.12).
2. O Celular toca com uma Oferta desse tipo, e ele aceita ou vê outra (3.11).
3. Setas no chão e o minimapa mostram o caminho até a retirada.
4. **Na Entrega,** ele para, desce, vai a pé até a Lanchonete, pega o Pedido e volta ao Veículo. **Na Corrida,** ele para a até 9 m do Passageiro 🎚️, que embarca sozinho.
5. As setas levam ao destino.
6. **Na Entrega,** ele desce de novo e leva o Pedido a pé até o Cliente. **Na Corrida,** o Passageiro desce sozinho.
7. Ele recebe o pagamento e a Gorjeta, e o Celular toca com a próxima Oferta.

Descer e subir usam um botão. Pegar e entregar acontecem ao chegar perto, sem apertar nada.

O destino sorteado fica a uma distância de 180 a 520 m pelas ruas 🎚️, respeitando a mão delas. Se não houver nenhum nessa faixa, vale o mais próximo dela.

### 3.2 Veículos

| Trabalho | Veículo | Velocidade máxima na rua 🎚️ |
|---|---|---|
| Entrega | Moto | 15 m/s |
| Corrida | Carro | 17 m/s |

- O Trabalho escolhido na tela de início define o Veículo. Não há outra combinação. No Passeio, o jogador escolhe entre a moto e o carro.
- A moto e o carro são do jogador desde o início. Nenhum Veículo é comprado.
- Para trocar, um botão no Celular volta à tela de início. Isso cancela, sem custo, o Trabalho em andamento, e o progresso salvo continua.
- Fora da rua todos andam mais devagar. Prédio e água barram a passagem, ponte não.
- Acelerando contra uma parede ainda dá para virar e sair.
- Bater em carro só freia, com buzina e aviso. Pedestres e cachorros dão um passo para o lado e nunca se machucam.

### 3.3 Dinheiro

| Ganho 🎚️ | Fixo | Por 100 m completos |
|---|---|---|
| Entrega | R$ 5 | R$ 1 |
| Corrida | R$ 8 | R$ 2 |

- **Gorjeta:** R$ 1 por Estrela 🎚️.
- **Distância paga:** a do caminho pelas ruas, na mão certa, entre a retirada e o destino.
- **Valores:** sempre reais inteiros.
- Só diminui quando o jogador compra algo e nunca fica negativo.
- Nunca se compra com dinheiro real.

Exemplo: uma Entrega de 350 m com 3 Estrelas paga 5 + 3 + 3 = **R$ 11**.

### 3.4 Estrelas

O tempo ideal é `parada + distância ÷ 6,5 m/s` 🎚️, igual para todos os Veículos. A parada é de 8 s na Corrida e de 20 s na Entrega 🎚️, que inclui subir no Veículo, descer e andar até o Cliente.

| Tempo gasto | Estrelas |
|---|---|
| até 1,3 × o ideal | 3 |
| até 2,2 × o ideal | 2 |
| acima disso | 1 |

O tempo não aparece na tela, para não pressionar. Ele para enquanto o jogo está pausado.

### 3.5 Garagem

- Abre pelo botão 🔧 ou pela tecla M enquanto não há Pedido ou Passageiro a bordo. Com algo a bordo, o botão fica desligado e explica: "Termine o trabalho primeiro".
- Com a Garagem aberta, o jogo pausa.
- Melhora só o Veículo em uso. Cada um guarda as próprias Melhorias.
- Se o dinheiro não dá, o item mostra quanto falta.

| Melhoria 🎚️ | Moto | Carro | Efeito |
|---|---|---|---|
| Velocidade | R$ 60 | R$ 120 | +20% na velocidade máxima |
| Espaço | R$ 60 | R$ 120 | Dois Pedidos ou dois Passageiros |
| Cor | R$ 10 | R$ 10 | Uma cor da paleta |

Velocidade e Espaço têm um nível só, por Veículo. Quem compra Espaço com uma Oferta tocando recebe outra, já com dois.

Cor pode ser comprada quantas vezes quiser. São oito: vermelho, laranja, verde, azul, roxo, rosa, branco e preto. Tocar numa cor só escolhe; quem cobra é o botão Pintar, para ninguém gastar sem querer. A cor que o Veículo já tem não é cobrada.

### 3.6 Espaço para dois

- Uma parada para buscar e duas para deixar. Vale para Entrega e Corrida.
- Com a Melhoria, toda Oferta é dupla: dois Pedidos da mesma Lanchonete, para dois Clientes, ou dois Passageiros no mesmo ponto. Sem ela, continua um só.
- O destino mais próximo da retirada vem primeiro. De um destino ao outro são de 80 a 520 m 🎚️, quando há lugar nessa faixa.
- Cada um paga pela distância entre a retirada e o próprio destino.
- Cada destino atendido conta como um Trabalho feito, com as próprias Estrelas e Gorjeta.
- O tempo ideal do segundo conta o caminho inteiro, passando pelo primeiro destino, e duas vezes a parada. Levar dois não reduz as Estrelas.
- O cartão mostra um 📍 para cada parada que falta, e o minimapa marca os destinos com 1 e 2.

### 3.7 Passageiro e curiosidades

- O Passageiro espera acenando na calçada, embarca e desce no destino. O carro só espera o embarque.
- O jogador pode descer do carro para passear, mas a Corrida só continua com ele ao volante.
- Durante a Corrida, ele conta curiosidades sobre a cidade em balões curtos, um de cada vez.
- Uma curiosidade ligada a um lugar aparece quando o carro passa perto dele. As outras preenchem os silêncios, menos perto do destino.
- Nenhuma se repete na mesma Corrida, e a Corrida seguinte começa pelas que ainda não apareceram.
- O balão fica na tela o tempo de uma criança ler: 3 segundos, mais 0,6 por palavra. Ele nunca cobre o carro nem a rua à frente; no celular em pé, ocupa o lugar do cartão do Trabalho. Com o jogador a pé, a conversa espera.
- Toda curiosidade tem uma fonte que pode ser conferida.

### 3.8 Progresso salvo

Fica só no aparelho, em `localStorage`, na chave `trampos`, e vale para todas as cidades:

```json
{
  "versao": 1,
  "dinheiro": 42,
  "trabalhos": 7,
  "estrelas": 18,
  "camera": 0,
  "veiculos": {
    "moto": { "velocidade": true, "espaco": false, "cor": "#d8322a" },
    "carro": { "velocidade": false, "espaco": false, "cor": "#d8322a" }
  }
}
```

- Salva a cada pagamento, a cada compra e a cada troca de câmera.
- Dado ausente ou inválido vira o estado inicial: R$ 0, moto e carro sem Melhorias e câmera da rua. Do formato antigo, sem `versao`, fica só a câmera.
- Sem `localStorage`, o jogo funciona e só não guarda.
- O Alfinete, o texto da busca e a escolha do Passeio nunca são salvos: a rua de casa da criança não fica gravada no aparelho.

### 3.9 Trânsito

- O Veículo começa no sentido permitido, e as setas nunca mandam entrar na contramão.
- Retiradas e destinos ficam só onde dá para chegar e sair na mão certa.
- Andar na contramão ou passar no vermelho é permitido e não tira Dinheiro nem Estrela. Na contramão, depois de cerca de um segundo, uma placa na tela aponta o sentido certo.
- Rua de mão única tem setas no asfalto e placas. Linha amarela separa mãos opostas, e branca, faixas do mesmo sentido.
- Os carros do trânsito seguem a mão, a faixa e as conversões proibidas. O movimento é típico, não ao vivo: avenida cheia, rua de bairro calma.
- Cada carro anda a 70% do limite da via 🎚️, sempre abaixo da velocidade da moto. Rua sem limite no mapa usa o padrão do seu tipo.
- Semáforos, placas de pare e de preferência ficam onde o OpenStreetMap informa, e os tempos do semáforo são inventados 🎚️: 9 s de verde e 3 s de amarelo. A linha no asfalto tem a cor do sinal, para ele ser visto também do alto.
- Lombada e travessia elevada ficam onde o mapa marca. O trânsito reduz para passar, a 4,5 e 6 m/s 🎚️, e todo veículo balança por cima. O jogador não é obrigado a reduzir.
- Sem sinal, passa primeiro quem está na rotatória, depois quem vem na rua maior e, entre iguais, quem vem da direita. O jogador não é obrigado a esperar.

### 3.10 A pé

- Um botão na tela, ou a tecla E, serve para **Descer**, com o Veículo parado, e para **Subir**, perto dele. Ele só aparece quando dá para usar.
- O jogador só sobe no próprio Veículo. Nos outros, parados ou em movimento, o botão não aparece.
- A pé, ele anda pela cidade toda com os mesmos controles, a 4 m/s 🎚️. Prédio e água barram a passagem.
- Ao descer, o Veículo encosta na beira da rua, para não prender o trânsito. Ele fica onde foi deixado: ninguém leva, e ele não some.
- O minimapa mostra o Veículo, e as setas levam de volta a ele quando o próximo passo é subir.
- Os carros param para o jogador a pé. Ele nunca se machuca.
- Lanchonete e Cliente ficam em frente a uma porta da rua. Sem porta por perto, a Lanchonete é uma barraca na calçada.
- Pedido só se pega e só se entrega a pé. Se ele chegar de Veículo, um aviso curto mostra o botão Descer.
- O Pedido vai na mão enquanto ele anda, e no baú enquanto ele pilota.

### 3.11 Celular

- Todo Trabalho chega pelo Celular. Ele abre no aplicativo do Trabalho escolhido no início, **Entregas** ou **Corridas**, e só mostra esse.
- O Celular toca e mostra **uma Oferta por vez**, com o que levar, o destino, a distância e o pagamento. Há dois botões: **Aceitar** e **Ver outra**. Ver outra não custa nada e não tem limite.
- Abre por um botão na tela ou pela tecla T, só com o Veículo parado ou a pé: ninguém usa o Celular dirigindo. Aberto, ele pausa o jogo.
- Sem Trabalho aceito, o jogador passeia livre, e o Celular continua avisando que há Oferta.
- Com um Trabalho em andamento, ele mostra o que falta fazer e não oferece outro.
- É um desenho do jogo: não acessa a internet, o telefone de verdade nem a localização da criança.

### 3.12 Passeio

- É a terceira escolha da tela de início, ao lado de Entregas e Corridas. Depois dela, o jogador escolhe a moto ou o carro, com as Melhorias que já comprou.
- O Celular não toca, e não há Oferta, Estrela, tempo nem Dinheiro a ganhar. O placar some. A Garagem continua aberta, e o jogador desce e anda a pé quando quiser.
- Um botão na tela volta à tela de início, sem o Celular.
- O jogador põe um **Alfinete** no mapa (3.13), um por vez, e as setas levam até ele na mão certa. Sem Alfinete não há setas.
- O cartão mostra a distância que falta pelas ruas, não em linha reta.
- A pé, as setas levam direto ao Alfinete, sem mandar voltar ao Veículo.
- Ao chegar, aparece "Você chegou!" com o nome da rua ou do Marco, o Alfinete some e o Passeio continua.
- Não há atalho para ir direto ao Alfinete: o caminho é o passeio.
- As curiosidades ligadas a um lugar aparecem a até 90 m dele 🎚️, no Veículo ou a pé, num balão com 💡. Cada uma aparece uma vez por Passeio. As que não são de um lugar ficam só na Corrida.

### 3.13 Mapa

- Abre a qualquer momento, também com o Veículo andando, ao tocar no minimapa ou pela tecla P. Aberto, ele pausa o jogo. Fecha por um botão, pela tecla P ou pela Esc. Com um Alfinete posto, há também o botão Ir.
- Ocupa a tela toda, com o norte no alto, e abre centrado no jogador.
- Arrastar move. Pinça, roda do mouse e os botões + e − aproximam. No teclado, as setas movem, + e − aproximam, e Enter põe o Alfinete no centro.
- De longe, mostra o nome dos Marcos e das avenidas. De perto, também o das outras ruas.
- **Em Entregas e Corridas,** serve só para olhar, com o destino atual à vista. Não há busca nem Alfinete, para não haver dois destinos nas mesmas setas.
- **No Passeio,** tocar num lugar põe o Alfinete, tocar em outro o muda, e tocar nele o tira. Tocar num Marco põe o Alfinete na rua em frente.
- O Alfinete vai para o ponto mais próximo aonde se chega e de onde se sai na mão certa. Tocar na água ou fora do mapa não faz nada.
- A busca, só no Passeio, acha ruas e Marcos pelo nome, sem ligar para acento e maiúscula, entende abreviações como "Dr.", e mostra sugestões. O mapa destaca a rua inteira, e o Alfinete cai no ponto dela mais perto do jogador.
- O nome digitado não sai do aparelho.

## 4. Cidades

Uma cidade é uma pasta só com dados, **nunca código**: assim, o que chega por pull request não executa nada no navegador das crianças.

| Arquivo | Conteúdo | Origem |
|---|---|---|
| `cidade.json` | nome, UF, centro, raio, comidas, lanchonetes, falas de clientes e de passageiros, curiosidades | escrito à mão |
| `mapa.json` | ruas (com limite, faixas e piso, quando informados), prédios, água, canais, verde, árvores (com a espécie, quando informada), muros e grades, faixas de pedestre, lugares de comida, sinais, conversões proibidas, pontos de ônibus, pátios, móveis de praça, serviços (posto, escola, igreja, farmácia, banco e estação), trilhos, passagens de nível, lombadas, linhas de energia e, se a cidade quiser, o chão visto por satélite | gerado do OpenStreetMap |
| `marcos.json` | marcos montados com caixa, cilindro, cone, esfera, anel, bloco e tubo; `perto`, opcional, diz a quantos metros do centro o nome aparece (38, se faltar) | escrito à mão |

- A área é um quadrado com `raio` de 300 a 2500 m do centro até a borda. O jogo monta em detalhe só as quadras em volta do jogador. As distantes, o terreno e o desenho do mapa também ficam prontos aos poucos, para a cidade maior não demorar mais a abrir.
- Com `"construcoes": "overture"` em `cidade.json`, o gerador acrescenta as construções da Overture Maps, que reúne contornos do OpenStreetMap, do Google e da Microsoft. Posição e contorno são reais; fachada, telhado e quase todas as alturas são inventados.
- Com `"cobertura": "worldcover"`, o gerador acrescenta o chão visto por satélite pela ESA WorldCover, em quadrados de 10 m: mato, mata e terra. O mangue conta como mata. É de 2021, e fica numa camada separada, porque a licença é outra (CC BY 4.0).
- Com `"foto"`, o gerador lê uma imagem do CBERS-4A, do INPE (CC BY 4.0), com 2 m por ponto em cinza e 8 m em cor. Dela saem o tipo de cada telhado (cerâmica, cinza, claro ou escuro) e o chão dos terrenos (mato, cimento ou terra), noutra camada separada. Saem também as construções que faltam nos mapas (mancha clara ou de cerâmica, em forma de retângulo e com sombra), conferidas uma a uma por uma pessoa ou agente, e os lugares com planta, onde nascem as árvores que o jogo inventa nos quintais. A foto não separa copa de grama, então essas árvores não são uma a uma as reais. A sombra na foto também dá a altura das torres que os mapas trazem baixas ou sem altura. A foto não entra no jogo. Onde ela deixa dúvida, valem as outras fontes ou o sorteio; o que o OpenStreetMap informa sobre um telhado vale mais que ela.
- O mato que o OpenStreetMap marca é chão aberto, não gramado: tem moita e, onde a foto vê planta, uma ou outra árvore inventada. O minimapa e o mapa grande pintam mato, mata, cimento e terra, para um terreno vazio de verdade não parecer pedaço que falta.
- Os mapas são gerados antes e publicados prontos. O jogo não consulta o OpenStreetMap, a Overture, a ESA nem o INPE.
- Sem construções da Overture, o jogo cria Lotes inventados onde faltam prédios, iguais em todos os aparelhos.
- A espécie que o OpenStreetMap informa define a árvore: palmeira-imperial alta, outra palmeira, copa verde ou a cor da flor. Muros e grades impedem a passagem e abrem nos portões, onde uma rua os atravessa e no trecho que invade a pista dos carros. Entre duas pistas de avenida em sentidos opostos há um canteiro gramado; onde o mapa não marca árvore nele, o jogo inventa algumas. Na beira de um açude ou lagoa, o chão entre a ciclovia, o calçadão e a água é todo de piso. A mureta segue a margem inteira numa linha contínua, pelo lado da água do calçadão, e só abre onde uma ponte ou um caminho a atravessa e onde outra água encosta, como na boca de um canal.
- **Lugares do dia a dia** ficam onde o OpenStreetMap marca: posto, escola, igreja, farmácia, banco e estação ganham letreiro com o nome do serviço, nunca com o da empresa. O letreiro vai no prédio que contém o ponto ou no mais perto, e a forma do prédio continua inventada. Escola tem barra colorida, e igreja católica, torre com cruz. Templo sem religião informada, ou de religião que não é cristã, fica como prédio comum, para o jogo não inventar a forma dele.
- **Posto** tem cobertura, bombas e totem sem marca. A construção vista do alto em cima do ponto do posto vira a cobertura; sem ela, o jogo põe uma, se couber.
- **Praças** têm bancos, lixeiras, mesas de piquenique, aparelhos de ginástica e brinquedos no lugar marcado. O que cai em cima de rua ou prédio vai para o lugar livre mais perto, até 5 m (8 m nos brinquedos), ou some.
- **Trilhos** aparecem onde o mapa os marca em uso, em obra ou parados, com placa na passagem de nível. Não passa trem.
- **Escadaria** é caminho de pedestre com degraus. A de passarela fica de fora, porque o jogo não tem passarela.
- **Caixas-d'água, antenas e torres de energia** ficam sempre à vista, para ajudar a se localizar. A posição é real; a altura e a forma são inventadas.
- Fotos de rua do Mapillary só servem para melhorar o OpenStreetMap, nunca direto no jogo. As anotações de Campina Grande estão em [fotos-campina-grande.md](fotos-campina-grande.md).
- As regras e os controles são os mesmos em todas as cidades.
- Com `"relevo": "gedtm30"`, o gerador acrescenta a altitude do chão pela OpenLandMap GEDTM30 v1.2, com um ponto a cada 30 m, sem prédios nem árvores. Fica numa camada separada (CC BY 4.0). O jogo a suaviza e deixa planos a água, a margem e o chão dos marcos grandes. Cidade sem relevo é plana.
- A ponte do OpenStreetMap que passa por cima de outra rua vira viaduto, com trânsito em cima e embaixo. As outras ficam no chão. Onde a rampa não cabe, a rua também fica no chão, como na Avenida José Américo, na Orla. No viaduto não se desce do veículo, e a borda segura.
- Na subida o veículo perde até um quarto da velocidade 🎚️ e nunca para. Na descida nada muda.
- Lago que o OpenStreetMap não tem pode entrar em `lagos`, no `cidade.json`, com o contorno traçado sobre a foto do INPE. Águas que se encostam ficam no mesmo nível.
- O crédito ao OpenStreetMap, e à Overture, ao Google, à Microsoft, à ESA WorldCover, à OpenLandMap e ao INPE quando usados, aparece na tela. Os mapas seguem a licença ODbL 1.0, menos as camadas de satélite.

Formato de uma curiosidade, com texto de 20 a 100 letras, em que `em` (latitude e longitude) é opcional:

```json
{ "texto": "…", "fonte": "https://…", "em": [-7.2240, -35.8789] }
```

## 5. Visual e som

- 3D realista, com cores sóbrias, céu com nuvens, sombras, água animada e trânsito. A referência é o clima e o nível de detalhe do Gêteá, sem copiar código, arte, vozes ou nome.
- Tudo é gerado por código: nenhuma imagem ou modelo 3D para baixar.
- **Carros** em três formas genéricas, hatch, sedã e utilitário, nas cores comuns da rua. Nenhuma copia um modelo real, e as placas são inventadas. A roupa das pessoas tem dobras e estampas.
- **Terreno vazio** tem terra, pedrisco e capim, que some ao longe. Parede tem marca de chuva, e janela espelha o céu.
- **Desgaste e sobras:** parede livre tem umidade no pé, escorrido no alto e cano de chuva. A que não tem janela ganha basculantes, reboco caído e trincas. Junto às casas há mato, pedras, tijolos e areia, que não barram a passagem.
- **Quiosque da praia** tem banquinhos e cocos no balcão, e mesas na areia. Vitrine mostra roupas, caixas e potes, sem marca.
- **Ônibus** passam só nas ruas de mais movimento, com cores inventadas. Param uns 5 segundos 🎚️ nos pontos que o mapa traz, onde há abrigo e gente esperando. Dá para ultrapassar.
- **Cenas de rua:** gente no ponto de ônibus, pipoqueiro, roda de bola nas quadras de esporte e, na praia, roda de bola, guarda-sóis e vendedor de coco. O lugar de cada uma é sempre o mesmo. São inventadas, menos os pontos de ônibus. Quem está nelas dá um passo para o lado e volta.
- **Placas de esquina** trazem o nome das duas ruas, na calçada, nos cruzamentos de ruas com nome. A placa é azul e genérica.
- **Bichos:** cachorros andam pelas calçadas, sentam de vez em quando e abanam o rabo para o jogador a pé. Pombos levantam voo quando ele chega perto, e pássaros rodam no alto. Nenhum se machuca.
- Carros e pessoas distantes usam modelos mais simples. Em tela de toque, a troca acontece mais perto.
- Três câmeras, trocadas por um botão ou pela tecla C, e a escolha fica salva: **inclinada**, do alto e girando com o veículo; **de cima**, com o norte sempre no alto da tela; e **da rua**, atrás do veículo, que é a inicial. Tudo que é visual precisa funcionar nas três.
- **A pé, no toque,** um direcional só faz tudo: para cima anda, para o lado anda virando, para baixo anda para trás. Ele aparece onde o dedo encosta, em qualquer ponto da parte de baixo da tela, e acompanha o dedo. Pouco dedo anda devagar e vira pouco. Na câmera de cima, o jogador vai para onde o dedo aponta na tela.
- **No Veículo, no toque,** o jogo acelera até uns 40 km/h 🎚️, e o jogador vira e freia:
  - **◀ e ▶** viram na hora, em qualquer ponto da rua, e só enquanto se aperta. Vale tocar em qualquer ponto da metade de baixo da tela, à esquerda ou à direita. Com dois dedos, vale o último, e soltar um devolve a vez ao outro.
  - **Começa leve e firma.** O volante sai com 35% da força e chega à força toda em meio segundo 🎚️: um toque curto corrige na reta, e segurar faz a esquina. Ao soltar, ele endireita depressa.
  - **✋** freia. Depois de soltar, o Veículo espera um instante antes de andar, para dar tempo de tocar em Descer. Parado, segurar dá ré.
  - Ele para sozinho em frente à retirada e ao destino, e atrás do carro da frente. Virar é o jeito de ir embora sem parar ali. Não para no semáforo.
  - Sem Trabalho aceito ele não anda, para dar tempo de atender o Celular. No Passeio, anda sempre.
- **Quem vira é o jogador.** No toque, sem apertar nada, o Veículo segue reto, mesmo que saia da rua. O jogo não mantém a faixa, não completa a esquina, não reduz para ela e não dá a meia-volta sozinho.
- **Placa da curva,** no toque: mostra o lado e a distância da próxima curva do caminho. A 30 m 🎚️ ela diz "Vire!", e o botão daquele lado pisca. Na divisão em Y, ela avisa quando o caminho não é o ramo mais reto. Se o caminho ficou para trás, diz "Volte". Sem destino, como no Passeio sem Alfinete, não há placa.
- No toque, as setas do chão preferem o caminho à frente, e só mandam voltar quando isso poupa mais de 80 m 🎚️.
- Na curva, o Veículo perde até 40% da velocidade máxima sozinho 🎚️, no toque e no teclado.
- Molduras, toldos e móveis de rua somem ao longe. Árvore entre a câmera e o veículo fica transparente.
- Há carros estacionados em ruas de mão única. Eles são obstáculos, mas nunca trancam uma rua. Ninguém estaciona no viaduto nem na faixa colada na rampa dele.
- Personagens adultos. Quem usa moto está sempre de capacete, e o jogador continua com ele a pé.
- **Dia ou noite,** escolhido na tela de início. Começa em dia, a escolha não fica salva e a hora não passa durante a partida. É só visual: regras, trânsito e pagamento são iguais. De noite há lua e estrelas, parte das janelas e vitrines fica acesa, os postes iluminam o chão, e o veículo do jogador e os do trânsito andam de farol aceso. A noite é clara, para a criança ver a rua e as pessoas.
- Som sintetizado e discreto, com botão para desligar. Nada é gravação.
  - O motor tem marchas, e o da moto é mais agudo que o do carro. A lombada dá duas batidas, uma por eixo.
  - A cidade soa em volta do jogador, e cada som vem do lado em que está: água do açude ou ondas do mar, o ônibus mais perto e o freio dele ao parar, e cachorro, que late quando o jogador chega a pé.
  - De dia cantam passarinhos e, de noite, grilos, mais vezes onde há verde.
  - Com o Celular, a Garagem ou o mapa aberto, a cidade e o motor se calam.

## 6. Requisitos técnicos

- Site estático, sem servidor, etapa de build ou dependência para instalar. O Three.js fica em `vendor/`.
- JavaScript em módulos, com nomes em português. Navegador com WebGL 2.
- Regras (dinheiro, rotas, terreno, estrelas) em módulos sem 3D, testados com `node --test`.
- Texto vindo de cidade entra na tela com `textContent`, nunca como HTML.
- Nenhuma chamada a serviço externo durante o jogo.
- Botões com nome acessível, foco visível e área de toque de pelo menos 44 px.

**Desempenho.** Meta: 60 quadros por segundo no computador e 30 em celular intermediário. Com o mapa de 5 km de lado, um Mac M1 e um Galaxy A54 ficam em 60. No A54, a cidade abre em cerca de 4 s, fora o download, e há quadros isolados de até 65 ms, de causa ainda não investigada. **Falta testar num celular mais fraco e numa partida longa.**

## 7. Situação

| Parte | Situação |
|---|---|
| Campina Grande, 5 km, com 15 marcos | pronta |
| João Pessoa, Centro e Orla, 5 km cada | mapas, textos, orla e casario da Praça Antenor Navarro prontos; faltam os outros marcos e a revisão dos textos |
| Três câmeras | prontas |
| Mão das ruas | pronta, falta alguém da cidade conferir os sentidos |
| Semáforos, movimento por rua e mapa mais fiel | pronto, falta conferir com alguém da cidade; fotos de rua na sessão M3 |
| Gerador de cidade e testes das cidades | prontos |
| Entrega de moto, estrelas, setas, minimapa, som e toque | prontos |
| Andar a pé, descer para pegar e entregar | pronto |
| Celular, com os aplicativos Entregas e Corridas, e tela de início com os dois trabalhos | pronto, falta testar com criança |
| Escolha entre Entregas e Corridas, carro dirigível, Corrida e Passageiro | pronto, falta testar com criança |
| Dinheiro e progresso salvo | pronto |
| Garagem, com velocidade, espaço e cor | pronta, falta testar com criança |
| Espaço para dois | pronto, falta testar com criança |
| Curiosidades | prontas, falta testar com criança |
| Visual de veículos, pessoas e luz | pronto |
| Visual de ruas, casas e árvores | pronto |
| Dia ou noite | pronto |
| Som da cidade e motores | pronto, falta testar com criança, com fone e num iPhone |
| Visual dos marcos de Campina Grande | os seis de 2026-12-31 esperam aprovação; falta alguém da cidade conferir todos |
| Passeio e mapa | prontos, falta testar com criança |
| Lugares do dia a dia, praças, trilhos, lombadas e placas de rua | prontos em Campina Grande, medidos no A54, falta conferir com moradores; os mapas de João Pessoa ainda não foram gerados com eles |
| Ladeiras e viadutos | prontos, falta conferir com moradores |
| Publicação | no ar desde 2026-12-26 |

## 8. Fora do escopo

Multijogador, bicicleta, comprar veículo, entrar em prédio, usar veículo dos outros, polícia, clima, passagem do tempo durante a partida, conta de usuário, ranking, compra com dinheiro real e cidade inteira num mapa só.

## 9. Em aberto

- **Nome:** o jogo se chamava Trampos e mudou em 2026-12-26, porque a Trampos.co tem a marca "TRAMPOS" em vigor no INPI, inclusive na classe 41, de educação e entretenimento. A busca do INPI, por palavra e por som, não achou marca "Busca e Leva". O código ainda usa `trampos` no console e na chave do `localStorage`, que o jogador não vê. O jogo não pediu registro de marca.
- **Fidelidade:** alguém de Campina Grande precisa conferir os marcos. A sessão V3 refez todos a partir de fotos; o tamanho do letreiro "Eu ❤️ CG" é estimado.
