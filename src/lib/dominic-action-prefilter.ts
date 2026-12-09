const ACTION_VERBS = [
  "write", "wrote", "written", "leave", "left", "send", "sent", "give", "gave",
  "promise", "promised", "promises", "prometo", "prometi", "cumpri",
  "buy", "bought", "bring", "brought", "pick up", "picked up", "take", "took",
  "plan", "planned", "schedule", "scheduled", "book", "booked", "reserve", "reserved",
  "save", "saved", "keep", "kept", "add", "added", "create", "created",
  "invite", "invited", "order", "ordered", "make", "made",
  "escrever", "escrevi", "escreve", "deixar", "deixei", "deixa", "mandar", "mandei",
  "manda", "dar", "dei", "compra", "comprar", "comprei", "trazer", "trouxe",
  "buscar", "busquei", "levar", "levei", "planejar", "planejei", "marcar", "marquei",
  "reservar", "reservei", "salvar", "salvei", "guardar", "guardei",
  "adicionar", "adicionei", "criar", "criei", "crie", "convidar", "convidei", "pedir", "pedi",
  "fazer", "fiz",
];

const ACTION_OBJECTS = [
  "letter", "note", "carta", "cartinha", "bilhete", "gift", "present", "presente",
  "flower", "flowers", "flores", "book", "livro", "ticket", "tickets", "ingresso",
  "date", "encontro", "coffee", "cafe", "dinner", "jantar", "movie", "cinema",
  "concert", "show", "walk", "passeio", "place", "lugar", "restaurant", "restaurante",
  "song", "musica", "playlist", "memory", "memoria", "photo", "foto", "profile",
  "reservation", "reserva", "keepsake", "lembranca", "surpresa", "surprise",
  "diary", "journal", "diario", "promise", "promises", "promessa", "promessas",
];

const LIVE_STATE_SIGNALS = [
  "i'm going to the kitchen", "i'm heading to the kitchen", "i'm in the kitchen",
  "i'm going to bed", "i'm taking a shower", "i'm making coffee", "i'm heading out",
  "i just got home", "i'm in the bedroom", "i'm in the living room",
  "vou pra cozinha", "estou na cozinha", "to na cozinha", "vou pro quarto",
  "vou tomar banho", "vou dormir", "vou sair", "cheguei em casa", "vou fazer cafe",
];

const REPLY_COMMITMENTS = [
  "i wrote you", "i wrote this for you", "i wrote a diary entry", "i wrote in my diary", "i wrote in the diary", "i made a diary entry", "i left you", "i left something for you",
  "i kept my promise", "i did what i promised", "i promise i will bring", "i promise i will get", "i promise ill bring", "i promise ill get", "i promise i'll bring", "i promise i'll get", "ill bring", "i'll bring", "i will bring", "i brought the book",
  "i owe you an apology", "i was wrong about that", "we talked it through",
  "we worked it out", "we made up", "we agreed to disagree",
  "i understand why that hurt", "i hear your boundary", "i will respect that boundary",
  "te devo um pedido de desculpas", "eu errei nisso", "a gente conversou e se resolveu",
  "entendi porque isso te magoou", "vou respeitar seu limite", "a gente combinou de discordar",
  "i'll tell you later", "i will tell you later", "i promise i'll tell you",
  "i'll get back to you", "i will get back to you",
  "vou te contar depois", "te conto depois", "prometo que vou te contar",
  "i won't forget", "i will not forget", "i'll make it up to you", "i owe you",
  "cumpri minha promessa", "cumpri o que prometi", "te prometo", "prometo que vou te contar",
  "não vou esquecer", "nao vou esquecer", "vou compensar",
  "i got you", "i bought you", "i brought you", "i picked up", "i made you",
  "i saved this", "i saved it for you", "i booked", "i reserved", "i ordered",
  "i'll take you", "i want to take you", "i am taking you", "let's go out",
  "let's go to", "we should go to", "i made a playlist", "i added this song",
  "i picked a place", "i wrote a note", "i left a note", "i brought flowers",
  "i got you flowers", "i got you a", "i made a reservation",
  "te escrevi", "escrevi no meu diario", "escrevi no diario", "escrevi pra voce", "deixei pra voce", "deixei algo pra voce",
  "comprei pra voce", "te comprei", "te trouxe", "trouxe pra voce",
  "fiz pra voce", "guardei pra voce", "salvei isso", "marquei pra gente",
  "reservei pra gente", "vou te levar", "quero te levar", "vamos sair",
  "vamos naquele", "fiz uma playlist", "escolhi um lugar", "deixei um bilhete",
  "escrevi uma carta", "te dei", "pedi pra gente",
  "vou escrever uma carta", "vou deixar uma carta", "vou te escrever uma carta",
  "vou preparar uma surpresa", "vou te convidar", "vou planejar nosso encontro",
  "vou marcar nosso encontro", "preparei uma carta", "a carta esta pronta",
  "i will write you a letter", "i'll write you a letter", "i will leave you a note",
  "i want to invite you", "i will plan our date", "i planned a date for us",
];

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function hasVerbAndObject(value: string): boolean {
  const verbs = ACTION_VERBS.join("|");
  const objects = ACTION_OBJECTS.join("|");
  const pattern = new RegExp(
    "\\b(?:" + verbs + ")\\b[\\s\\S]{0,72}\\b(?:" + objects + ")\\b|\\b(?:" + objects + ")\\b[\\s\\S]{0,72}\\b(?:" + verbs + ")\\b",
    "i",
  );
  return pattern.test(value);
}

function isExplicitUserActionRequest(value: string): boolean {
  const requestLead = /\b(?:can you|could you|would you|please|i want you to|i'd like you to|let's|lets|make me|write me|create me|can we|could we|quero que voce|pode|poderia|por favor|faz|faca|escreve|escreva|cria|crie|vamos|marca|marque|planeja|planeje|me da|me escreve|me faz)\b/i;
  return requestLead.test(value) && hasVerbAndObject(value);
}

/**
 * Cheap deterministic gate. It keeps the model-based action interpreter for
 * concrete requests or replies that appear to create a persistent world object.
 */
export function shouldInterpretDominicActions(userMessage: string, replies: string[]): boolean {
  const user = normalize(userMessage);
  const assistant = normalize(replies.join("\n"));
  if (!user.trim() && !assistant.trim()) return false;

  if (REPLY_COMMITMENTS.some((phrase) => assistant.includes(phrase))) return true;
  if (LIVE_STATE_SIGNALS.some((phrase) => user.includes(phrase) || assistant.includes(phrase))) return true;
  const movement = /\b(?:walks?|heads?|moves?|goes?|leaves?|enters?|returns?|sits?|stands?|caminha|entra|sai|volta|senta|levanta)\b[\s\S]{0,45}\b(?:kitchen|bedroom|bathroom|living room|hall|outside|home|cozinha|quarto|banheiro|sala|corredor|rua|casa)\b/i;
  if (movement.test(user) || movement.test(assistant)) return true;
  // Only explicit requests from the user justify interpreting a new persistent action.
  // A casual verb + object in ordinary conversation is not enough to spend another model call.
  if (isExplicitUserActionRequest(user)) return true;

  // A concrete invitation can be phrased without naming an object noun.
  const invitation = /\b(?:take you out|ask you out|go out with you|let's go out|we should go out|te levar pra sair|vamos sair juntos|vamos sair juntas)\b/i;
  return invitation.test(user) || invitation.test(assistant);
}
