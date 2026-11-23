const CATEGORIAS = [
  "Todas",
  "Hambúrguer Artesanal",
  "Lanche de Bairro & Kikão",
  "Pizza",
  "Macarronadas & Lasanhas",
  "Esfihas, Árabe & Pastéis",
  "Peixarias",
  "Café Regional & Tacacá",
  "Sushi, Ramen & Yakissoba",
  "Churrasco, Espetinhos & Galeteria",
  "Feijoada, Self-Service & Marmitex",
  "Bares, Bolinhos & Porções",
  "Açaí, Sorvetes & Docerias"
];

const ESTABELECIMENTOS_INICIAIS = [
  {
    id: "est-01",
    nome: "Café Regional Naíza",
    categoria: "Café Regional & Tacacá",
    bairro: "Parque 10 de Novembro",
    zona: "Centro-Sul",
    faixaPreco: "$$",
    arCondicionado: true,
    fazDelivery: true,
    pratosDestaque: ["X-Caboquinho Completo", "Tapioca de Tucumã", "Banana Frita c/ Queijo"]
  },
  {
    id: "est-02",
    nome: "Peixaria Morada do Peixe",
    categoria: "Peixarias",
    bairro: "Ponta Negra",
    zona: "Oeste",
    faixaPreco: "$$$",
    arCondicionado: true,
    fazDelivery: false,
    pratosDestaque: ["Tambaqui Assado na Brasa", "Caldeirada de Tambaqui", "Pirarucu de Casaca"]
  },
  {
    id: "est-03",
    nome: "Tacacá da Gisela",
    categoria: "Café Regional & Tacacá",
    bairro: "Praça da Saudade / Centro",
    zona: "Sul",
    faixaPreco: "$",
    arCondicionado: false,
    fazDelivery: true,
    pratosDestaque: ["Tacacá Tradicional", "Vatapá Amazônico", "Mingau de Milho"]
  },
  {
    id: "est-04",
    nome: "JSK Burger",
    categoria: "Hambúrguer Artesanal",
    bairro: "Adrianópolis",
    zona: "Centro-Sul",
    faixaPreco: "$$",
    arCondicionado: true,
    fazDelivery: true,
    pratosDestaque: ["Smash Duplo Bacon", "Batata Rústica c/ Cheddar", "Milkshake Artesanal"]
  },
  {
    id: "est-05",
    nome: "Kikão do Mini Chef",
    categoria: "Lanche de Bairro & Kikão",
    bairro: "Planalto",
    zona: "Centro-Oeste",
    faixaPreco: "$",
    arCondicionado: false,
    fazDelivery: true,
    pratosDestaque: ["Kikão Especial da Casa", "X-Salada Prensado", "Suco Natural"]
  },
  {
    id: "est-06",
    nome: "Loppiano Pizzaria",
    categoria: "Pizza",
    bairro: "Vieiralves",
    zona: "Centro-Sul",
    faixaPreco: "$$$",
    arCondicionado: true,
    fazDelivery: true,
    pratosDestaque: ["Marguerita Forno a Lenha", "Calabresa Especial", "Portuguesa"]
  },
  {
    id: "est-07",
    nome: "Amo Lasanha",
    categoria: "Macarronadas & Lasanhas",
    bairro: "Flores",
    zona: "Centro-Sul",
    faixaPreco: "$$",
    arCondicionado: true,
    fazDelivery: true,
    pratosDestaque: ["Lasanha à Bolonhesa Gratinada", "Lasanha Quatro Queijos", "Rondelli ao Molho Branco"]
  },
  {
    id: "est-08",
    nome: "Samurai Negro Sushi Bar",
    categoria: "Sushi, Ramen & Yakissoba",
    bairro: "Ponta Negra",
    zona: "Oeste",
    faixaPreco: "$$$",
    arCondicionado: true,
    fazDelivery: true,
    pratosDestaque: ["Hot Filadélfia", "Combinado 30 Peças", "Yakissoba Misto"]
  },
  {
    id: "est-09",
    nome: "Bar do Armando",
    categoria: "Bares, Bolinhos & Porções",
    bairro: "Centro",
    zona: "Sul",
    faixaPreco: "$$",
    arCondicionado: false,
    fazDelivery: false,
    pratosDestaque: ["Bolinho de Pirarucu", "Cerveja Gelada", "Tábua de Carne de Sol"]
  },
  {
    id: "est-10",
    nome: "Espetinho do Suzuki",
    categoria: "Churrasco, Espetinhos & Galeteria",
    bairro: "Cidade Nova",
    zona: "Norte",
    faixaPreco: "$",
    arCondicionado: false,
    fazDelivery: true,
    pratosDestaque: ["Espeto de Picanha", "Kafta na Brasa", "Jantinha Completa"]
  },
  {
    id: "est-11",
    nome: "Açaí Cremoso Helô",
    categoria: "Açaí, Sorvetes & Docerias",
    bairro: "Coroado",
    zona: "Leste",
    faixaPreco: "$",
    arCondicionado: true,
    fazDelivery: true,
    pratosDestaque: ["Açaí Regional c/ Farinha d'Água", "Tigela c/ Cupuaçu", "Açaí Tradicional"]
  },
  {
    id: "est-12",
    nome: "Engenho Cozinha Brasileira",
    categoria: "Feijoada, Self-Service & Marmitex",
    bairro: "Chapada",
    zona: "Centro-Sul",
    faixaPreco: "$$",
    arCondicionado: true,
    fazDelivery: true,
    pratosDestaque: ["Feijoada Completa de Sábado", "Self-Service Executivo", "Marmitex Caseiro"]
  }
];

const AVALIACOES_INICIAIS = [
  {
    id: "rev-1",
    estabelecimentoId: "est-01",
    autorHandle: "@comilao_do_planalto",
    autorAvatar: "PL",
    verificado: true,
    tipoConsumo: "SALAO",
    prato: "X-Caboquinho Completo",
    sabor: 4.8,
    preco: 4.5,
    espera: 4.2,
    contexto: 4.7,
    comentario: "Tucumã bem fresco, queijo coalho no ponto e salão refrigerado. Chegar cedo no domingo evita fila.",
    data: "2026-11-14"
  },
  {
    id: "rev-2",
    estabelecimentoId: "est-02",
    autorHandle: "@cacador_tambaqui",
    autorAvatar: "TM",
    verificado: true,
    tipoConsumo: "SALAO",
    prato: "Tambaqui Assado na Brasa",
    sabor: 4.9,
    preco: 4.2,
    espera: 4.0,
    contexto: 4.6,
    comentario: "Costela e banda bem assadas sem ressecar. Acompanhamentos servidos com fartura.",
    data: "2026-11-10"
  },
  {
    id: "rev-3",
    estabelecimentoId: "est-05",
    autorHandle: "@fiscal_do_kikao",
    autorAvatar: "KK",
    verificado: true,
    tipoConsumo: "DELIVERY",
    prato: "Kikão Especial da Casa",
    sabor: 4.6,
    preco: 4.9,
    espera: 4.4,
    contexto: 4.5,
    comentario: "Chegou bem embalado, molhos separados e lanche pesado pelo valor cobrado.",
    data: "2026-11-18"
  },
  {
    id: "rev-4",
    estabelecimentoId: "est-07",
    autorHandle: "@critico_manauara",
    autorAvatar: "MC",
    verificado: true,
    tipoConsumo: "DELIVERY",
    prato: "Lasanha à Bolonhesa Gratinada",
    sabor: 4.7,
    preco: 4.4,
    espera: 4.5,
    contexto: 4.6,
    comentario: "Camadas bem recheadas, sem excesso de molho ralo no fundo da marmita.",
    data: "2026-11-19"
  }
];

