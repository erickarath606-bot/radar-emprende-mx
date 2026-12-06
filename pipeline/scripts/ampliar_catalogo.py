"""Amplía catalogo.csv (unos 330 productos). Solo agrega filas nuevas; no toca las existentes.

Cada grupo: categoría, SCIAN de comercio al por menor o manufactura ligera, rubro ENIGH y productos
como "Nombre|sinónimo;sinónimo".
"""

from __future__ import annotations

import csv
import sys
import unicodedata
from pathlib import Path

CSV = Path(__file__).resolve().parents[1] / "catalogo.csv"
TARGET = 400  # tope de seguridad; el plan pedía 300 y se dejaron todas las categorías

GROUPS: list[tuple[str, str, str, list[str]]] = [
    ("Alimentos", "311812", "alimentos", [
        "Galletas decoradas|galletas personalizadas;galletas de mantequilla", "Pasteles personalizados|pasteles de cumpleaños;tortas de cumpleaños",
        "Cupcakes|pastelitos;mantecadas decoradas", "Brownies|brownies de chocolate", "Conchas rellenas|pan dulce relleno",
        "Pan de masa madre|pan de fermentación natural", "Roscas de reyes|rosca de reyes", "Pan de muerto",
        "Churros rellenos|churros", "Donas artesanales|donas glaseadas",
    ]),
    ("Alimentos", "311999", "alimentos", [
        "Mermeladas artesanales|mermelada casera", "Granola|granola artesanal;avena tostada", "Crema de cacahuate|mantequilla de maní",
        "Chocolate artesanal|chocolate de mesa;cacao", "Dulces típicos mexicanos|dulces mexicanos;cocadas;jamoncillos",
        "Ate de membrillo|ate;dulce de membrillo", "Cajeta|dulce de leche de cabra", "Chiles en escabeche|chiles en vinagre",
        "Salsas embotelladas|salsa picante;salsa casera", "Chamoy|chamoy artesanal", "Especias y condimentos|especias;sazonadores",
        "Mole en pasta|mole poblano;mole negro", "Tortillas de harina|tortillas sobaqueras", "Tortillas de maíz azul|tortillas hechas a mano",
        "Totopos artesanales|totopos;chips de maíz", "Frutos secos|nueces;almendras;mix de nueces", "Chicharrón preparado|chicharrones preparados",
        "Palomitas gourmet|palomitas de maíz", "Paletas de hielo artesanales|paletas de agua;paletas de crema", "Helado artesanal|nieve artesanal;helado casero",
        "Comida vegana|productos veganos;comida plant based", "Snacks sin gluten|productos sin gluten", "Queso artesanal|quesos de rancho;queso oaxaca",
        "Embutidos artesanales|chorizo artesanal;longaniza", "Carne seca|machaca;cecina", "Mariscos congelados|camarón congelado",
        "Comida casera para llevar|comida corrida;comida para llevar", "Viandas saludables|comida saludable a domicilio;meal prep",
        "Sushi a domicilio|sushi", "Pizzas artesanales|pizza a la leña", "Hamburguesas al carbón|hamburguesas",
        "Tacos al pastor|taquería", "Birria|birria de res;tacos de birria", "Elotes y esquites|esquites;elotes preparados",
        "Aguachiles|aguachile", "Pozole|pozole rojo", "Gorditas|gorditas de chicharrón", "Crepas|crepas dulces",
        "Waffles|wafles", "Fresas con crema|fresas con crema batida", "Gelatinas artesanales|gelatinas de mosaico",
        "Flanes|flan napolitano", "Arroz con leche|arroz con leche casero", "Tejuino|tejuino frío",
    ]),
    ("Bebidas", "312111", "alimentos", [
        "Kombucha|té fermentado", "Té artesanal|té de hojas sueltas;infusiones", "Jugos naturales|jugos verdes;jugos prensados en frío",
        "Smoothies|licuados de fruta", "Café frío|cold brew", "Tepache|tepache artesanal", "Pulque|pulque curado",
        "Vino mexicano|vino de Baja California;vino tinto", "Tequila artesanal|tequila", "Raicilla", "Licores de frutas|licor artesanal;rompope",
        "Bebidas energéticas naturales|bebida energética", "Agua alcalina|agua purificada", "Chocolate caliente|chocolate de agua",
        "Bubble tea|té de burbujas;tapioca",
    ]),
    ("Belleza", "465111", "cuidado_personal", [
        "Maquillaje|cosméticos;labiales", "Skincare coreano|cosmética coreana;k beauty", "Sérum facial|serum;sérum de vitamina c",
        "Bloqueador solar|protector solar", "Crema corporal|crema hidratante", "Aceites esenciales|aceite esencial;aromaterapia",
        "Shampoo sólido|champú sólido", "Productos para barba|aceite para barba;bálsamo para barba", "Tintes para cabello|tinte;decolorante",
        "Pestañas postizas|pestañas;extensiones de pestañas", "Brochas de maquillaje|pinceles de maquillaje", "Esmaltes de uñas|barniz de uñas",
        "Productos para rizos|método curly;crema para rizos", "Exfoliantes corporales|exfoliante de café", "Sales de baño|bombas de baño",
        "Desodorante natural|desodorante sin aluminio", "Perfumes artesanales|perfume", "Mascarillas faciales|mascarilla de arcilla",
    ]),
    ("Belleza", "812110", "cuidado_personal", [
        "Extensiones de cabello|extensiones;pelucas", "Microblading|cejas", "Lifting de pestañas|rizado de pestañas",
        "Depilación con cera|depilación;cera depilatoria", "Maquillaje para eventos|maquillista", "Barbería|corte de cabello para hombre",
        "Masajes|spa;masaje relajante", "Peinados para fiesta|peinados",
    ]),
    ("Ropa", "463211", "vestido_calzado", [
        "Ropa de dama|ropa para mujer;blusas", "Ropa de caballero|ropa para hombre;camisas", "Vestidos de fiesta|vestidos de noche",
        "Ropa interior|lencería;brasieres", "Pijamas|ropa de dormir", "Trajes de baño|bikinis;ropa de playa", "Pants|conjuntos deportivos",
        "Sudaderas|hoodies", "Chamarras|chaquetas", "Jeans|pantalones de mezclilla", "Ropa de talla grande|tallas extra;curvy",
        "Uniformes escolares|uniformes", "Uniformes médicos|filipinas;scrubs", "Ropa de trabajo|ropa industrial", "Ropa bordada|blusas bordadas;ropa típica",
        "Rebozos|rebozo", "Guayaberas|guayabera", "Ropa para yoga|leggings;mallas", "Calcetines estampados|calcetines",
        "Ropa con estampado personalizado|sublimación;playeras personalizadas", "Botas vaqueras|botas", "Sandalias|chanclas",
        "Zapatos de piel|calzado de piel", "Botines|botas de mujer", "Zapatos para niña|calzado infantil",
        "Tenis de segunda mano|tenis usados;sneakers usados", "Ropa vintage|ropa retro", "Disfraces|disfraces para adulto;cosplay",
    ]),
    ("Accesorios", "463310", "cuidado_personal", [
        "Relojes|reloj de pulso", "Aretes|aretes de plata;arracadas", "Collares|cadenas;dijes", "Pulseras|brazaletes",
        "Anillos|anillos de plata", "Joyería de plata|plata de Taxco", "Bisutería|bisutería fina", "Accesorios para cabello|pinzas para cabello;diademas",
        "Carteras|billeteras", "Mochilas|backpacks", "Cinturones|cinturones de piel", "Bolsas de piel|bolsos;bolsas de mano",
        "Sombreros|sombrero de palma", "Bufandas|pashminas", "Lentes de lectura|lentes",
    ]),
    ("Hogar", "466111", "vivienda", [
        "Cojines decorativos|cojines", "Cortinas|persianas", "Tapetes|alfombras", "Cuadros decorativos|arte para pared;pinturas",
        "Espejos decorativos|espejos", "Lámparas|lámparas de mesa;iluminación", "Macetas|macetas de barro", "Organizadores|cajas organizadoras",
        "Repisas flotantes|repisas", "Muebles de jardín|muebles para exterior", "Colchones|colchón", "Sábanas|ropa de cama;edredones",
        "Toallas|toallas de baño", "Vajillas|platos;vajilla de cerámica", "Talavera|cerámica de Talavera", "Utensilios de cocina|sartenes;ollas",
        "Vasos y tazas personalizadas|tazas", "Artículos de barro|cazuelas de barro;jarros", "Decoración navideña|adornos navideños;árbol de navidad",
        "Hamacas|hamaca", "Muebles de herrería|herrería", "Muebles reciclados|muebles de palet", "Artículos para cocina|accesorios de cocina",
        "Filtros de agua|purificador de agua", "Paneles solares|calentador solar",
    ]),
    ("Hogar", "465912", "limpieza_cuidado_casa", [
        "Detergente ecológico|detergente biodegradable", "Jabón para trastes|lavatrastes", "Aromatizantes|difusores de aroma;ambientadores",
        "Desinfectantes|cloro;gel antibacterial", "Bolsas biodegradables|bolsas compostables", "Insecticida natural|repelente",
        "Escobas y trapeadores|artículos de limpieza", "Servicio de limpieza|limpieza de casas",
    ]),
    ("Jardín", "466410", "vivienda", [
        "Suculentas|cactus;cactáceas", "Bonsáis|bonsai", "Semillas|semillas de hortalizas", "Abono orgánico|composta;humus de lombriz",
        "Huertos urbanos|huerto en casa", "Árboles frutales|plantas frutales", "Orquídeas|orquídea", "Pasto sintético|pasto artificial",
    ]),
    ("Mascotas", "465912", "limpieza_cuidado_casa", [
        "Ropa para perro|suéteres para perro", "Camas para mascotas|camas para perro", "Collares para perro|correas;pecheras",
        "Juguetes para perro|mordederas", "Arena para gato|arena sanitaria", "Rascadores para gato|rascador",
        "Premios para perro|snacks para perro;galletas para perro", "Peceras|acuarios;peces", "Alimento para aves|alpiste",
        "Estética canina|baño para perros;grooming", "Paseo de perros|paseador de perros",
    ]),
    ("Niños", "465311", "educacion_esparcimiento", [
        "Peluches|muñecos de peluche", "Muñecas|muñecas de trapo", "Juguetes de madera|juguetes artesanales", "Rompecabezas|puzzles",
        "Juegos de mesa|juegos de tablero", "Bloques de construcción|bloques armables", "Juguetes Montessori|material Montessori",
        "Carriolas|carreolas", "Pañales de tela|pañales ecológicos", "Accesorios para bebé|artículos para bebé",
        "Mochilas escolares|mochilas para niños", "Fiestas infantiles|animación de fiestas", "Libros infantiles|cuentos",
        "Bicicletas para niños|bicicleta infantil", "Disfraces infantiles|disfraces para niños",
    ]),
    ("Papelería", "465311", "educacion_esparcimiento", [
        "Agendas|planners;agendas personalizadas", "Libretas artesanales|cuadernos", "Stickers|calcomanías;pegatinas",
        "Invitaciones personalizadas|invitaciones de boda;invitaciones digitales", "Material de arte|pinturas acrílicas;acuarelas",
        "Útiles escolares|lista de útiles", "Sellos personalizados|sellos de goma", "Tarjetas de presentación|tarjetas",
        "Etiquetas personalizadas|etiquetas", "Libros usados|libros de segunda mano",
    ]),
    ("Regalos", "465912", "educacion_esparcimiento", [
        "Cajas de regalo|regalos personalizados", "Desayunos sorpresa|desayuno a domicilio", "Globos|arreglos de globos",
        "Fotos impresas|impresión de fotos", "Rompecabezas personalizados|puzzle personalizado", "Llaveros personalizados|llaveros",
        "Artículos de resina|resina epóxica;llaveros de resina", "Recuerdos para boda|souvenirs;recuerditos", "Canastas navideñas|canasta de regalo",
        "Ramos de flores|flores a domicilio;rosas",
    ]),
    ("Eventos", "532282", "educacion_esparcimiento", [
        "Renta de mobiliario para fiestas|renta de sillas y mesas", "Mesas de dulces|candy bar", "Banquetes|catering",
        "Fotografía de eventos|fotógrafo", "DJ para fiestas|sonido para fiestas", "Inflables|brincolines", "Pasteles de boda|pastel de bodas",
        "Piñatas|piñata", "Centros de mesa|arreglos de mesa", "Renta de vestidos|vestidos en renta",
    ]),
    ("Salud", "464113", "salud", [
        "Proteína en polvo|proteína whey", "Vitaminas|multivitamínico", "Colágeno|colágeno hidrolizado", "Productos herbolarios|remedios naturales;herbolaria",
        "Aparatos ortopédicos|fajas;rodilleras", "Cubrebocas|mascarillas", "Básculas|báscula digital", "Termómetros|oxímetro",
    ]),
    ("Deportes", "465312", "educacion_esparcimiento", [
        "Bicicletas|bici;bicicleta de montaña", "Pesas|mancuernas;equipo de gimnasio", "Tapetes de yoga|mat de yoga",
        "Balones|balón de fútbol", "Artículos de pesca|cañas de pescar", "Equipo de camping|casas de campaña", "Patinetas|skateboard",
        "Patines|patines en línea", "Raquetas de pádel|pádel", "Artículos de box|guantes de box", "Clases de baile|clases de zumba",
        "Entrenador personal|coach fitness",
    ]),
    ("Tecnología", "466312", "educacion_esparcimiento", [
        "Audífonos|audífonos inalámbricos;earbuds", "Celulares reacondicionados|celulares usados", "Smartwatch|reloj inteligente",
        "Bocinas bluetooth|bocinas", "Teclados mecánicos|teclados", "Laptops usadas|computadoras usadas", "Mica para celular|protector de pantalla",
        "Reparación de celulares|servicio técnico de celulares", "Cámaras de seguridad|cámaras wifi", "Luces led|tiras led",
        "Consolas de videojuegos|videojuegos", "Drones|dron", "Memorias usb|discos duros",
    ]),
    ("Artesanías", "339999", "educacion_esparcimiento", [
        "Alebrijes|alebrije", "Textiles bordados|bordados a mano", "Artesanías de barro negro|barro negro", "Cestería|canastas tejidas",
        "Tejido a crochet|amigurumis;crochet", "Macramé|tapices de macramé", "Artesanías huicholes|arte wixárika;chaquira",
        "Cerámica artesanal|cerámica", "Artículos de cuero|marroquinería", "Velas artesanales de cera de abeja|velas de cera de abeja",
        "Juguetes tradicionales mexicanos|baleros;trompos", "Papel picado|papel picado personalizado",
    ]),
    ("Autos", "468211", "transporte", [
        "Refacciones para auto|autopartes", "Accesorios para auto|accesorios automotrices", "Llantas|neumáticos",
        "Lavado de autos|autolavado", "Aceite para motor|lubricantes", "Refacciones para moto|accesorios para moto",
        "Cascos para moto|casco", "Polarizado de autos|polarizado",
    ]),
    ("Servicios", "561990", "educacion_esparcimiento", [
        "Clases de inglés|cursos de inglés", "Clases de regularización|asesorías escolares", "Diseño de logotipos|diseño gráfico",
        "Manejo de redes sociales|community manager", "Costura y arreglos de ropa|costurera", "Mantenimiento de aires acondicionados|minisplit",
        "Fumigación|control de plagas", "Mudanzas|fletes",
    ]),
]


def slugify(text: str) -> str:
    plain = unicodedata.normalize("NFD", text).encode("ascii", "ignore").decode().lower()
    return "-".join("".join(c if c.isalnum() else " " for c in plain).split())[:80]


def main() -> None:
    with CSV.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    seen = {r["slug"] for r in rows}
    added = 0
    for categoria, scian, rubro, items in GROUPS:
        for item in items:
            nombre, _, sinonimos = item.partition("|")
            slug = slugify(nombre)
            if slug in seen or len(rows) >= TARGET:
                continue
            seen.add(slug)
            rows.append({"slug": slug, "nombre": nombre, "sinonimos": sinonimos, "scian": scian, "rubro_enigh": rubro, "categoria": categoria})
            added += 1
    with CSV.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["slug", "nombre", "sinonimos", "scian", "rubro_enigh", "categoria"], lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"agregados {added}; total {len(rows)}", file=sys.stderr)


if __name__ == "__main__":
    main()
