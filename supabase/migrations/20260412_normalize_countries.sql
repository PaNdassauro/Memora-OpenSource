-- Normalize country names: fix accent inconsistencies
-- Run this in Supabase SQL Editor

-- Americas
UPDATE assets SET country = 'República Dominicana' WHERE country = 'Republica Dominicana';
UPDATE assets SET country = 'México' WHERE country = 'Mexico';
UPDATE assets SET country = 'Colômbia' WHERE country = 'Colombia';
UPDATE assets SET country = 'Bolívia' WHERE country = 'Bolivia';
UPDATE assets SET country = 'Panamá' WHERE country = 'Panama';
UPDATE assets SET country = 'Nicarágua' WHERE country = 'Nicaragua';

-- Europe
UPDATE assets SET country = 'Espanha' WHERE country IN ('Spain', 'España');
UPDATE assets SET country = 'França' WHERE country IN ('France', 'Franca');
UPDATE assets SET country = 'Itália' WHERE country IN ('Italy', 'Italia');
UPDATE assets SET country = 'Áustria' WHERE country IN ('Austria', 'Austriá');
UPDATE assets SET country = 'Suíça' WHERE country IN ('Suica', 'Switzerland');
UPDATE assets SET country = 'Bélgica' WHERE country IN ('Belgica', 'Belgium');
UPDATE assets SET country = 'Polônia' WHERE country = 'Polonia';
UPDATE assets SET country = 'República Tcheca' WHERE country = 'Republica Tcheca';
UPDATE assets SET country = 'Tchéquia' WHERE country = 'Tchequia';
UPDATE assets SET country = 'Romênia' WHERE country = 'Romenia';
UPDATE assets SET country = 'Grécia' WHERE country = 'Grecia';
UPDATE assets SET country = 'Croácia' WHERE country = 'Croacia';
UPDATE assets SET country = 'Sérvia' WHERE country = 'Servia';
UPDATE assets SET country = 'Hungria' WHERE country = 'Hungary';
UPDATE assets SET country = 'Bulgária' WHERE country = 'Bulgaria';
UPDATE assets SET country = 'Eslováquia' WHERE country = 'Eslovaquia';
UPDATE assets SET country = 'Eslovênia' WHERE country = 'Eslovenia';
UPDATE assets SET country = 'Estônia' WHERE country = 'Estonia';
UPDATE assets SET country = 'Letônia' WHERE country = 'Letonia';
UPDATE assets SET country = 'Lituânia' WHERE country = 'Lituania';
UPDATE assets SET country = 'Albânia' WHERE country = 'Albania';
UPDATE assets SET country = 'Bósnia e Herzegovina' WHERE country = 'Bosnia e Herzegovina';
UPDATE assets SET country = 'Moldávia' WHERE country = 'Moldavia';
UPDATE assets SET country = 'Mônaco' WHERE country = 'Monaco';
UPDATE assets SET country = 'Rússia' WHERE country = 'Russia';
UPDATE assets SET country = 'Ucrânia' WHERE country = 'Ucrania';
UPDATE assets SET country = 'Islândia' WHERE country = 'Islandia';
UPDATE assets SET country = 'Finlândia' WHERE country = 'Finlandia';
UPDATE assets SET country = 'Noruega' WHERE country = 'Norway';
UPDATE assets SET country = 'Dinamarca' WHERE country = 'Denmark';
UPDATE assets SET country = 'Suécia' WHERE country = 'Sweden';

-- Asia
UPDATE assets SET country = 'Japão' WHERE country = 'Japan';
UPDATE assets SET country = 'Índia' WHERE country = 'India';
UPDATE assets SET country = 'Tailândia' WHERE country = 'Tailandia';
UPDATE assets SET country = 'Vietnã' WHERE country = 'Vietna';
UPDATE assets SET country = 'Indonésia' WHERE country = 'Indonesia';
UPDATE assets SET country = 'Malásia' WHERE country = 'Malasia';
UPDATE assets SET country = 'Turquia' WHERE country IN ('Turkey', 'Türkiye');
UPDATE assets SET country = 'Arábia Saudita' WHERE country = 'Arabia Saudita';
UPDATE assets SET country = 'Emirados Árabes Unidos' WHERE country = 'Emirados Arabes Unidos';
UPDATE assets SET country = 'Jordânia' WHERE country = 'Jordania';
UPDATE assets SET country = 'Líbano' WHERE country = 'Libano';
UPDATE assets SET country = 'Síria' WHERE country = 'Siria';
UPDATE assets SET country = 'Paquistão' WHERE country = 'Paquistao';
UPDATE assets SET country = 'Mongólia' WHERE country = 'Mongolia';
UPDATE assets SET country = 'Cazaquistão' WHERE country = 'Cazaquistao';
UPDATE assets SET country = 'Afeganistão' WHERE country = 'Afeganistao';
UPDATE assets SET country = 'Armênia' WHERE country = 'Armenia';
UPDATE assets SET country = 'Azerbaijão' WHERE country = 'Azerbaijao';
UPDATE assets SET country = 'Geórgia' WHERE country = 'Georgia';

-- Oceania
UPDATE assets SET country = 'Austrália' WHERE country = 'Australia';
UPDATE assets SET country = 'Nova Zelândia' WHERE country = 'Nova Zelandia';
UPDATE assets SET country = 'Polinésia Francesa' WHERE country = 'Polinesia Francesa';

-- Africa
UPDATE assets SET country = 'África do Sul' WHERE country = 'Africa do Sul';
UPDATE assets SET country = 'Quênia' WHERE country = 'Quenia';
UPDATE assets SET country = 'Nigéria' WHERE country = 'Nigeria';
UPDATE assets SET country = 'Etiópia' WHERE country = 'Etiopia';
UPDATE assets SET country = 'Tanzânia' WHERE country = 'Tanzania';
UPDATE assets SET country = 'Moçambique' WHERE country = 'Mocambique';
UPDATE assets SET country = 'Namíbia' WHERE country = 'Namibia';
UPDATE assets SET country = 'Zâmbia' WHERE country = 'Zambia';
UPDATE assets SET country = 'Zimbábue' WHERE country = 'Zimbabue';
UPDATE assets SET country = 'Tunísia' WHERE country = 'Tunisia';
UPDATE assets SET country = 'Argélia' WHERE country = 'Argelia';
UPDATE assets SET country = 'Líbia' WHERE country = 'Libia';
UPDATE assets SET country = 'Sudão' WHERE country = 'Sudao';
UPDATE assets SET country = 'Somália' WHERE country = 'Somalia';
UPDATE assets SET country = 'Camarões' WHERE country = 'Camaroes';
