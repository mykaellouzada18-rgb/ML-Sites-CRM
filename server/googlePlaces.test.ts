import { describe, expect, it, vi } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { buildSearchAreas, GOOGLE_PLACES_FIELD_MASK, normalizeGooglePlace, searchGooglePlaces, verifyGooglePlacesApiKey } from "./integrations/googlePlaces";

describe("Google Places normalization", () => {
  it("cria uma malha de 25 áreas internas para ampliar a cobertura da cidade", () => {
    expect(buildSearchAreas({ lat: -23.55, lng: -46.63 })).toHaveLength(25);
  });
  it("usa uma única máscara de campos para evitar detalhes individuais por empresa", () => {
    expect(GOOGLE_PLACES_FIELD_MASK).toContain("places.id");
    expect(GOOGLE_PLACES_FIELD_MASK).toContain("places.websiteUri");
    expect(GOOGLE_PLACES_FIELD_MASK).toContain("places.googleMapsUri");
    expect(GOOGLE_PLACES_FIELD_MASK).toContain("places.nationalPhoneNumber");
    expect(GOOGLE_PLACES_FIELD_MASK).toContain("places.internationalPhoneNumber");
    expect(GOOGLE_PLACES_FIELD_MASK).toContain("places.rating");
    expect(GOOGLE_PLACES_FIELD_MASK).toContain("places.userRatingCount");
  });

  it("normaliza somente dados retornados pelo Places e preserva campos ausentes", () => {
    expect(normalizeGooglePlace({
      id: "ChIJ-example",
      displayName: { text: "Salão Exemplo" },
      formattedAddress: "Rua Exemplo, 123 - São José do Rio Preto - SP",
      addressComponents: [
        { longText: "São José do Rio Preto", types: ["locality", "political"] },
        { shortText: "SP", types: ["administrative_area_level_1", "political"] },
      ],
      nationalPhoneNumber: "(17) 3000-0000",
      internationalPhoneNumber: "+55 17 3000-0000",
      googleMapsUri: "https://maps.google.com/?cid=example",
    })).toEqual({
      providerPlaceId: "ChIJ-example",
      name: "Salão Exemplo",
      address: "Rua Exemplo, 123 - São José do Rio Preto - SP",
      city: "São José do Rio Preto",
      state: "SP",
      phone: "+55 17 3000-0000",
      website: undefined,
      googleMapsUrl: "https://maps.google.com/?cid=example",
      rating: undefined,
      reviewCount: undefined,
    });
  });

  it("descarta respostas sem identificador ou nome em vez de inventar informações", () => {
    expect(normalizeGooglePlace({ id: "ChIJ-incompleto" })).toBeNull();
  });

  it("faz buscas por áreas com FieldMask restrita, sem Place Details por empresa", async () => {
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("geocode")) return new Response(JSON.stringify({ results: [{ geometry: { location: { lat: 51.5072, lng: -0.1276 } } }] }), { status: 200 });
      expect(init?.method).toBe("POST");
      expect(init?.headers).toMatchObject({ "X-Goog-Api-Key": "server-only-key", "X-Goog-FieldMask": GOOGLE_PLACES_FIELD_MASK });
      expect(JSON.parse(String(init?.body))).toMatchObject({ textQuery: "salão de beleza em Londres", pageSize: 20 });
      return new Response(JSON.stringify({ places: [{ id: "ChIJ-real", displayName: { text: "Salão Real" } }] }), { status: 200 });
    });
    await expect(searchGooglePlaces({ segment: "salão de beleza", city: "Londres", requestedResults: 500 }, "server-only-key", fetcher)).resolves.toMatchObject([{ providerPlaceId: "ChIJ-real", name: "Salão Real" }]);
    expect(fetcher).toHaveBeenCalledTimes(26);
  });

  it("usa apenas as páginas estritamente necessárias para atender a quantidade solicitada", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ geometry: { location: { lat: -23.55, lng: -46.63 } } }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ places: [{ id: "ChIJ-1", displayName: { text: "Empresa 1" } }], nextPageToken: "page-2" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ places: [{ id: "ChIJ-2", displayName: { text: "Empresa 2" } }]}), { status: 200 }));
    await expect(searchGooglePlaces({ segment: "salão", city: "São Paulo", state: "SP", requestedResults: 2 }, "server-only-key", fetcher)).resolves.toHaveLength(2);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(JSON.parse(String(fetcher.mock.calls[2]?.[1]?.body))).toMatchObject({ pageToken: "page-2", pageSize: 1 });
  });

  it("combina áreas internas, remove duplicidades e interrompe em 60 empresas reais sem website", async () => {
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("geocode")) return new Response(JSON.stringify({ results: [{ geometry: { location: { lat: -23.55, lng: -46.63 } } }] }), { status: 200 });
      const body = JSON.parse(String(init?.body)) as { pageToken?: string; locationRestriction?: unknown };
      const page = body.pageToken ? Number(body.pageToken) : 0;
      const tile = JSON.stringify(body.locationRestriction);
      const places = Array.from({ length: 20 }, (_, index) => ({
        id: index === 0 ? "shared-place" : `${tile}-${page}-${index}`,
        displayName: { text: `Empresa real ${page}-${index}` },
      }));
      return new Response(JSON.stringify({ places, ...(page < 2 ? { nextPageToken: String(page + 1) } : {}) }), { status: 200 });
    });
    const results = await searchGooglePlaces({ segment: "barbearia", city: "São Paulo", requestedResults: 60 }, "server-only-key", fetcher);
    expect(results).toHaveLength(60);
    expect(new Set(results.map(result => result.providerPlaceId)).size).toBe(60);
    expect(results.every(result => !result.website)).toBe(true);
    expect(fetcher.mock.calls.filter(([url]) => String(url).includes("places:searchText"))).toHaveLength(6);
    expect(fetcher.mock.calls.filter(([url]) => String(url).includes("places:searchText")).every(([, init]) => Boolean(JSON.parse(String(init?.body)).locationRestriction))).toBe(true);
  });

  it("valida a credencial configurada com uma consulta mínima de Places", async () => {
    await expect(verifyGooglePlacesApiKey()).resolves.toBe(true);
  }, 15_000);

  it("não referencia GOOGLE_MAPS_API_KEY no código entregue ao navegador", async () => {
    const clientDirectory = resolve(import.meta.dirname, "../client/src");
    const entries = await readdir(clientDirectory, { recursive: true, withFileTypes: true });
    const clientFiles = entries.filter(entry => entry.isFile() && /\.(?:ts|tsx)$/.test(entry.name));
    const source = await Promise.all(clientFiles.map(entry => readFile(resolve(entry.parentPath, entry.name), "utf8")));
    expect(source.join("\n")).not.toContain("GOOGLE_MAPS_API_KEY");
  });
});

it("ignora resultados com website e continua nas áreas seguintes até encontrar empresas sem site", async () => {
  let searchCalls = 0;
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("geocode")) return new Response(JSON.stringify({ results: [{ geometry: { location: { lat: -23.55, lng: -46.63 } } }] }), { status: 200 });
    searchCalls += 1;
    const places = searchCalls === 1
      ? [{ id: "ChIJ-with-site", displayName: { text: "Empresa com site" }, websiteUri: "https://example.com" }]
      : [{ id: "ChIJ-without-site", displayName: { text: "Empresa sem site" } }];
    return new Response(JSON.stringify({ places }), { status: 200 });
  });

  const results = await searchGooglePlaces({ segment: "clínica", city: "São Paulo", requestedResults: 1 }, "server-only-key", fetcher);
  expect(results).toEqual([expect.objectContaining({ providerPlaceId: "ChIJ-without-site", website: undefined })]);
  expect(searchCalls).toBe(2);
});
