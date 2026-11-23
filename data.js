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

// Catálogo inicial pesquisado em fontes públicas. São sugestões de cadastro,
// sem nota, foto, endereço, faixa de preço ou modalidade não confirmados.
const NOMES_POR_CATEGORIA = {
  "Hambúrguer Artesanal": [
    "Burgers & Burgers", "Taverna Spell", "Dome's Burgers", "JSK Burgers",
    "Home's Burger", "Malibu", "Mindu Burger", "Nomadic", "Winners Hamburgueria", "Kairoz Burguer"
  ],
  "Lanche de Bairro & Kikão": [
    "Filho da Fruta do Batata", "Edmilson Lanches", "Pizzaria e Lanchonete da Praça",
    "Papaléguas", "Dogão Lanche", "Lanchonete Amazônia", "Energia Lanche",
    "Lanche do Bolinha", "Lanche Nunes", "Acre Lanche"
  ],
  "Pizza": [
    "Vignoli Manaus", "Bona Cucina Italiana", "Splash Pizza", "Loppiano Pizza",
    "Pizzaria Eloin", "Pizzaria Pingüim", "Marinara Pizzaria & Restaurante",
    "Villa Itally", "Cantina Ghiotto", "Pizza à Bessa"
  ],
  "Macarronadas & Lasanhas": [
    "Miraglia Casa de Pizzas e Massas", "O Faraó Pizzas e Massas", "Cantina Ghiotto",
    "Loppiano Pizza", "Marinara Pizzaria & Restaurante", "Bona Cucina Italiana",
    "LaMassa Pizzaria", "Vignoli Manaus", "Splash Pizza", "Villa Itally"
  ],
  "Esfihas, Árabe & Pastéis": [
    "Pastelotta", "O Pastelão", "Skina do Pastel", "M&M Pastéis",
    "Delícias do Árabe", "Sarah Cozinha Árabe", "Esfirra do Cheff",
    "Rainha da Esfiha", "Esfirra Expresso do Pretinho", "Sabores do Líbano Delivery"
  ],
  "Peixarias": [
    "Peixaria do Juvenal", "Amazônico Peixaria Regional", "Tambaqui de Banda",
    "Peixaria Morada do Peixe", "Peixaria Poraquê", "Restaurante Canto da Peixada",
    "Peixaria Parintina", "Peixaria Bom Gosto", "O Pescador Peixaria Regional", "Peixaria Zagaia"
  ],
  "Café Regional & Tacacá": [
    "Café Regional Naíza", "Café Regional Priscila", "Café da Manhã Tradicional",
    "Café Regional Shalom", "ArtCafé Manaus", "Angatu Café", "Seringal",
    "Casa da Pamonha", "Café Regional da Teka", "Tacacá da Gisela"
  ],
  "Sushi, Ramen & Yakissoba": [
    "Suysei Sushi & Comida Japonesa", "Kin Sushi Bar", "Nozawa Japanese Restaurant",
    "Samurai Vieiralves", "Kawamura", "Taychi", "Matsuri", "Ichiban",
    "Mori Izakaya", "Donburi Manaus"
  ],
  "Churrasco, Espetinhos & Galeteria": [
    "Churrascaria Coqueiro Verde", "Churrascaria Búfalo", "Churrascaria El Toro Loco",
    "Churrascaria Bosque Grill", "Gaúcho's Churrascaria", "Churrascaria Boi Gordo",
    "Churrascaria Nelore", "Churrascaria Rancho Country", "Churrascaria Sinuelo",
    "Frango Carioca Galeteria & Churrascaria"
  ],
  "Feijoada, Self-Service & Marmitex": [
    "Restaurante Fiorentina", "Kilomania", "Quitutes Refeições", "Confraria da Vila",
    "Restaurante Sabor Caseiro", "Restaurante Alemã", "Caboclo Culinária Amazônica",
    "Farofa in Box", "Cachaçaria do Dedé", "Restaurante Ana Rita"
  ],
  "Bares, Bolinhos & Porções": [
    "Alice's Happy Rock", "Aretê Delícias Regionais", "Bambu Bar", "Bar Calçada Alta",
    "Bar Rigudos", "Biatüwi", "Confraria do Aranha", "Dom Chiquito Bar e Petiscaria",
    "Flutuante Bar e Restaurante Solar de Tupã", "Varanda's Rio Negro"
  ],
  "Açaí, Sorvetes & Docerias": [
    "Sorveteria Glacial", "Sorvetes Carioca", "MeltenCo Manaus", "Frutos de Goiás",
    "Açaí do Coronel", "Açaizero Açaíteria e Sorveteria", "KM Gourmets Açaí & Doceria",
    "Point Herculano's Açaíteria & Sorveteria", "Maoki Açaí", "Açaí do Barão"
  ]
};

const slug = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ESTABELECIMENTOS_INICIAIS = Object.entries(NOMES_POR_CATEGORIA)
  .flatMap(([categoria, nomes]) => nomes.map((nome) => ({
    id: `catalogo-${slug(categoria)}-${slug(nome)}`,
    nome,
    categoria,
    bairro: "A confirmar",
    zona: "A confirmar",
    faixaPreco: "A confirmar",
    fazSalao: null,
    arCondicionado: null,
    fazDelivery: null,
    pratosDestaque: []
  })));

// O catálogo começa sem notas, relatos ou mídia: as avaliações virão de usuários.
const AVALIACOES_INICIAIS = [];
