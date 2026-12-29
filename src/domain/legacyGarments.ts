// Only migrate enum values. User-entered names, tags and IDs must survive verbatim.
const legacyCategories = new Map<string, string>(
  Object.entries({
    camiseta: 't_shirt',
    camisa: 'shirt',
    pullover: 'sweater',
    pantalon: 'pants',
    pantalon_corto: 'shorts',
    falda: 'skirt',
    vestido: 'dress',
    abrigo: 'coat',
    chaqueta: 'jacket',
    sudadera: 'sweatshirt',
    zapato: 'shoes',
    zapatilla: 'sneakers',
    bota: 'boots',
    accesorio: 'accessory',
  }),
);
const legacyColors = new Map<string, string>(
  Object.entries({
    negro: 'black',
    blanco: 'white',
    gris: 'gray',
    azul: 'blue',
    azul_marino: 'navy',
    rojo: 'red',
    verde: 'green',
    amarillo: 'yellow',
    naranja: 'orange',
    rosa: 'pink',
    morado: 'purple',
    marron: 'brown',
  }),
);

export function readWardrobeField(key: string, value: unknown): unknown {
  if (key === 'category' && typeof value === 'string') return legacyCategories.get(value) ?? value;
  if (key === 'colors' && Array.isArray(value))
    return value.map((color) =>
      typeof color === 'string' ? legacyColors.get(color) ?? color : color,
    );
  return value;
}
