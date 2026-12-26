# Fotos de rua de Campina Grande

O que as fotos mostram e o OpenStreetMap ainda não tem. Serve para uma pessoa conferir e enviar pela própria conta; depois, `npm run cidade -- campina-grande` leva o dado ao jogo. As fotos não entram no jogo.

## Por onde o dado entra

- **Mapillary: só pelo OpenStreetMap.** Os [termos](https://www.mapillary.com/terms) (seção 13) deixam usar as fotos para editar o OpenStreetMap. Não há permissão clara para levar o dado direto ao jogo.
- **Panoramax: pelo OpenStreetMap, por enquanto.** As 122 fotos da área estão no servidor da OpenStreetMap França. A [wiki](https://wiki.openstreetmap.org/wiki/Panoramax) diz que ele libera dados tirados das fotos em CC BY ou ODbL, o que permitiria o uso direto. Falta ler isso nas regras do próprio servidor, que estava fora do ar em 25/12/2026.

## Anotações

| Lugar | Foto | O que se vê | No OpenStreetMap | O que fazer lá |
|---|---|---|---|---|
| Rua Doutor Severino Cruz, na beira do Açude Velho | [20/06/2023](https://www.mapillary.com/app/?pKey=1285768615659212&focus=photo) | fileira de palmeiras-imperiais entre a rua e a água; carros estacionados desse lado | as palmeiras já estão, com a espécie | nada |
| Avenida Prefeito Severino Cabral, perto da Rua João Lelis | [11/06/2016](https://www.mapillary.com/app/?pKey=3836182763135365&focus=photo) | canteiro central com palmeiras e outras árvores; acostamento de pedra; placa de 50 km/h; tapume num terreno | 70 árvores do canteiro, marcadas pela imagem aérea da Bing ([edição 193834002](https://www.openstreetmap.org/changeset/193834002)) | dizer quais são palmeiras (`leaf_type=palm`) |
| Avenida Canal, perto da Escola Adventista | [20/06/2023](https://www.mapillary.com/app/?pKey=811286900224539&focus=photo) | árvores grandes e fechadas do lado do canal; muros pintados e portão de garagem do outro lado | o Canal do Prado está, com 5 m de largura; quase nenhuma árvore | marcar as árvores ao longo do canal e os muros (`barrier=wall`) |
| Avenida Professor Almeida Barreto, a oeste do açude | [19/06/2023](https://www.mapillary.com/app/?pKey=1048604609455901&focus=photo) | comércio colado na calçada, de um e dois andares, e galpão de telhado em duas águas; sem canteiro; placa de 50 km/h dos dois lados | nenhuma árvore por perto, e a foto quase não mostra árvores | conferir o limite (`maxspeed=50`) e os andares (`building:levels`) |
| Rua Miguel Couto, esquina com a Rua Doutor João Moura | [20/06/2023](https://www.mapillary.com/app/?pKey=3519700804952860&focus=photo) | semáforo na esquina; torre de vidro perto do açude | nenhum sinal a menos de 100 m | marcar o semáforo (`highway=traffic_signals`): no jogo, os carros passariam a parar ali |
| Avenida Marechal Floriano Peixoto, no Centro, perto do Shopping Cirne Center | [12/06/2016](https://www.mapillary.com/app/?pKey=1466010737067365&focus=photo) | canteiro com palmeiras e outras árvores; abrigo de ônibus; prédios altos colados na calçada | dois pontos de ônibus; 88 árvores do canteiro, marcadas pela imagem aérea da Bing ([edição 193834498](https://www.openstreetmap.org/changeset/193834498)) | dizer quais são palmeiras (`leaf_type=palm`) |
| Rua Paulo Frontin, no lado sul do Açude Velho | [01/07/2018](https://www.mapillary.com/app/?pKey=305720294348040&focus=photo) | calçadão largo com muitas árvores fechadas e palmeiras; grade azul e muro do outro lado | 4 árvores a 60 m | marcar as árvores do calçadão e a grade (`barrier=fence`) |
| Rua João Florentino de Carvalho, no lado leste do Açude Velho | [20/06/2023](https://www.mapillary.com/app/?pKey=829338854818128&focus=photo) | árvores grandes e palmeiras dos dois lados da pista; do lado do açude, faixa de calçamento de pedra com carros estacionados | nenhuma árvore a 60 m; o jogo mostra o trecho sem árvores | marcar as árvores (`natural=tree`) e a faixa de estacionamento (`amenity=parking`) |
| Avenida Marechal Floriano Peixoto, esquina com a Rua Tavares Cavalcante | [18/02/2024](https://www.mapillary.com/app/?pKey=985686592898701&focus=photo) | lojas térreas coladas na calçada, com porta de enrolar; paredes gastas e muro baixo | nenhuma árvore a 60 m; a foto só mostra as lojas | conferir os andares (`building:levels=1`) |
| Rua Giló Guedes, chegando ao Viaduto Elpídio de Almeida | [20/01/2018](https://www.mapillary.com/app/?pKey=287424989533626&focus=photo) | viaduto estaiado, com uma torre alta de concreto e cabos em leque; árvores embaixo; placas de direção | o viaduto está, em três ramos, sem dizer que é estaiado; nenhuma árvore a 60 m | marcar `bridge:structure=cable-stayed` no trecho com cabos e as árvores |
| Avenida Prefeito Severino Cabral, esquina com a Rua Basílio Araújo | [20/01/2018](https://www.mapillary.com/app/?pKey=294043658860735&focus=photo) | canteiro com árvores baixas; semáforo; postes com muitos fios; muro com grade azul num estacionamento | dois semáforos a menos de 80 m; as árvores do canteiro entraram na edição 193834002 | marcar a grade (`barrier=fence`) |
| Ciclovia do Açude Velho | foto enviada por quem mantém o projeto, sem link da página de origem | ciclovia de piso vermelho, sem tracejado amarelo, com bicicleta branca pintada no chão; ao lado, sem grama no meio, calçadão de bloco em tons de bege e marrom até a água; do lado da rua, grama e palmeiras | a ciclovia está, sem a cor | nada: o jogo já pinta a ciclovia de vermelho e cobre de piso o vão até o calçadão |

São amostras: um ou dois pontos por avenida, não a avenida inteira. A posição de cada árvore não dá para tirar de uma foto só. Nas avenidas Prefeito Severino Cabral e Marechal Floriano Peixoto, o canteiro foi seguido de ponta a ponta na imagem aérea da Bing, que o OpenStreetMap pode usar.

## Canteiros seguidos pela imagem aérea

As ruas de duas pistas com mais de 300 m que não tinham árvore no mapa, mais o trecho da João Florentino de Carvalho, vistas de ponta a ponta na imagem da Bing. As árvores entraram sem a espécie. A imagem está uns 2 m deslocada das ruas do mapa, e por isso cada árvore foi posta no meio do canteiro ou na margem do canal.

| Rua | Árvores marcadas | Edição |
|---|---|---|
| Luiza Bezerra Motta | 50 | [193844650](https://www.openstreetmap.org/changeset/193844650) |
| Conselheiro Joseph Noujaim, nas margens do canal | 38 | 193844650 |
| Raimundo Nonato de Araújo | 31 | 193844650 |
| Severino Trindade | 27 | 193844650 |
| Pedro Leal | 19 | 193844650 |
| Basílio Araújo | 16 | 193844650 |
| Dom Pedro I | 31 | [193844761](https://www.openstreetmap.org/changeset/193844761) |
| Giló Guedes, nas margens do canal | 19 | 193844761 |
| Ministro José Américo de Almeida | 15 | 193844761 |
| João Florentino de Carvalho | 8 | 193844761 |
| Miguel Couto | 1 | 193844761 |

- **Sem árvore no canteiro, e o jogo já está certo:** Doutor Elpídio de Almeida e João Quirino, vistas em parte.
- **Félix Araújo:** poucas árvores, só na ponta sul; não marcadas.
- **João da Mata:** há umas 18 árvores no canteiro, mas o mapa desenha as duas pistas a 6 m uma da outra, e elas cairiam no asfalto do jogo. Não marcadas.
- **Joseph Noujaim e Giló Guedes:** 36 árvores não marcadas, porque o canal e as pistas do mapa não deixam lugar para elas. Antes seria preciso acertar o traçado do canal.

O Viaduto Elpídio de Almeida está no jogo com a pista elevada, a torre e os cabos. O lugar e as medidas da torre saíram desta foto, por estimativa.
