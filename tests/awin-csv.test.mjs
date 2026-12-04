import test from "node:test";
import assert from "node:assert/strict";
import { parseDelimitedText, normalizeAwinFeedList, normalizeAwinProductRows, buildAwinFeedListUrl, isTrustedAwinProductFeedUrl } from "../worker/src/awin-csv.js";

test("CSV Awin detecta vírgulas, aspas, vírgulas internas e linhas multilinha", () => {
  const rows = parseDelimitedText('product_id,product_name,description\r\n1,"Caneca, azul","Linha 1\nLinha 2"\r\n');
  assert.equal(rows[0].product_name, "Caneca, azul");
  assert.equal(rows[0].description, "Linha 1\nLinha 2");
});

test("CSV Awin aceita BOM UTF-8, delimitador ponto e vírgula e aspas escapadas", () => {
  const rows = parseDelimitedText('\uFEFFproduct_id;product_name\n2;"Copo ""Premium"""\n');
  assert.equal(rows[0].product_name, 'Copo "Premium"');
});

test("CSV Awin rejeita campos entre aspas incompletos e cabeçalhos duplicados", () => {
  assert.throws(() => parseDelimitedText('id,name\n1,"aberto'), /não foi fechado/);
  assert.throws(() => parseDelimitedText('id,id\n1,2'), /duplicados/);
});

test("Lista de feeds normaliza anunciantes, status, formato e link sem expor segredo", () => {
  const csv = 'Advertiser ID,Advertiser Name,Membership Status,Datafeed Format,Feed ID,Language,No of products,URL\n123,Loja Exemplo,active,Awin,99,Portuguese,250,https://productdata.awin.com/datafeed/download/apikey/secret-value';
  const [feed] = normalizeAwinFeedList(csv);
  assert.equal(feed.advertiserId, "123");
  assert.equal(feed.membershipStatus, "active");
  assert.equal(feed.format, "awin");
  assert.equal(feed.productCount, 250);
  assert.match(feed.downloadUrl, /^https:\/\//);
});

test("Produtos CSV Awin normalizam preço, moeda, imagem e deep link rastreável", () => {
  const csv = 'product_id,product_name,description,merchant_deep_link,aw_deep_link,merchant_image_url,search_price,currency,brand_name\n987,Cafeteira,Modelo 2,"https://loja.example/p/987","https://www.awin1.com/cread.php?awinmid=1&awinaffid=2","https://img.example/987.jpg",249.90,BRL,Marca';
  const [product] = normalizeAwinProductRows(csv);
  assert.equal(product.productId, "987");
  assert.equal(product.title, "Cafeteira");
  assert.equal(product.price, 249.9);
  assert.equal(product.currency, "BRL");
  assert.equal(product.affiliateUrl, "https://www.awin1.com/cread.php?awinmid=1&awinaffid=2");
});

test("Awin feed list URL validates publisher and key before building official endpoint", () => {
  assert.match(buildAwinFeedListUrl("3171011", "ABCDEFGH12345678"), /3171011/);
  assert.throws(() => buildAwinFeedListUrl("bad-id", "ABCDEFGH12345678"), /inválido/);
});

test("Awin product feed downloads accept only official HTTPS productdata host", () => {
  assert.equal(isTrustedAwinProductFeedUrl("https://productdata.awin.com/datafeed/download/apikey/secret"), true);
  assert.equal(isTrustedAwinProductFeedUrl("http://productdata.awin.com/datafeed/download/apikey/secret"), false);
  assert.equal(isTrustedAwinProductFeedUrl("https://evil.example/datafeed/download/apikey/secret"), false);
  assert.equal(isTrustedAwinProductFeedUrl("https://productdata.awin.com.evil.example/datafeed/download/apikey/secret"), false);
});

test("Produtos CSV Awin convertem preço brasileiro e rejeitam deep links fora do domínio Awin", () => {
  const csv = [
    "product_id,product_name,merchant_deep_link,aw_deep_link,search_price,currency,ean",
    '988,Produto,"https://loja.example/p/988","https://www.awin1.com/cread.php?x=1","1.234,56",BRL,7891234567890',
    '989,Falso,"https://loja.example/p/989","https://evil.example/click",20.00,BRL,'
  ].join("\n");
  const [product] = normalizeAwinProductRows(csv);
  assert.equal(product.productId, "988");
  assert.equal(product.price, 1234.56);
  assert.equal(product.gtin, "7891234567890");
});
