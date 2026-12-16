-- ACE rabies submission: breed and color codes.
-- Owners still type breed and color in their own words (pets.breed, pets.colors_markings).
-- Each pet also gets an ACE breed code and color code: guessed automatically, then confirmed by a
-- volunteer at check-in (pets.ace_confirmed). Rabies certificates print the ACE names.
-- Corrections are remembered (ace_aliases), so the same spelling is guessed right next time.
-- Notes on ACE's lists: duplicate names AIREDALE TERRIER (AIR/ART) and GUARD DOG (GD/DOG) keep one
-- code each (the other is hidden); breeds ACE gave no species were assigned dog or cat by us;
-- RACOON, FERRET and ASIAN LEOPARD CAT (NO1, listed as a dog) are left out; MIXED BREED (MIX) is for dogs, cats use MXC.

create extension if not exists pg_trgm with schema extensions;

-- The code lists from ACE. species: dog, cat or both. hidden: a duplicate name we don't offer.
create table if not exists public.ace_breeds (
  code text primary key,
  name text not null,
  species text not null check (species in ('dog', 'cat', 'both')),
  hidden boolean not null default false
);
create table if not exists public.ace_colors (
  code text primary key,
  name text not null
);

-- Spellings people use, learned from volunteers' confirmations. alias is normalized (ace_norm).
-- species is '' for colors.
create table if not exists public.ace_aliases (
  kind text not null check (kind in ('breed', 'color')),
  species text not null default '',
  alias text not null,
  code text not null,
  updated_at timestamptz not null default now(),
  primary key (kind, species, alias)
);

alter table public.ace_breeds enable row level security;
alter table public.ace_colors enable row level security;
alter table public.ace_aliases enable row level security;
drop policy if exists "anyone can read ace breeds" on public.ace_breeds;
create policy "anyone can read ace breeds" on public.ace_breeds for select to anon, authenticated using (true);
drop policy if exists "anyone can read ace colors" on public.ace_colors;
create policy "anyone can read ace colors" on public.ace_colors for select to anon, authenticated using (true);
drop policy if exists "staff can read ace aliases" on public.ace_aliases;
create policy "staff can read ace aliases" on public.ace_aliases for select to authenticated using (true);
drop policy if exists "staff can add ace aliases" on public.ace_aliases;
create policy "staff can add ace aliases" on public.ace_aliases for insert to authenticated with check (true);
drop policy if exists "staff can update ace aliases" on public.ace_aliases;
create policy "staff can update ace aliases" on public.ace_aliases for update to authenticated using (true) with check (true);

insert into public.ace_breeds (code, name, species, hidden) values
  ('ABY', 'ABYSSINIAN', 'cat', false),
  ('AFF', 'AFFENPINSCHER', 'dog', false),
  ('AFG', 'AFGHAN HOUND (TAZI)', 'dog', false),
  ('ADI', 'AIDI', 'dog', false),
  ('AID', 'AINU DOG (HOHKAIDO DOG, AINU KEN)', 'dog', false),
  ('AIR', 'AIREDALE TERRIER', 'dog', false),
  ('ART', 'AIREDALE TERRIER', 'dog', true),
  ('AKB', 'AKBASH DOG', 'dog', false),
  ('AKI', 'AKITA (AKITA INU)', 'dog', false),
  ('AKX', 'AKITA MIXED', 'dog', false),
  ('AKK', 'ALASKAN KLEE KAI', 'dog', false),
  ('ALM', 'ALASKAN MALAMUTE', 'dog', false),
  ('AMX', 'ALASKAN MALAMUTE MIXED', 'dog', false),
  ('COS', 'AMER COCKER SPANIEL', 'dog', false),
  ('BTC', 'AMERICAN BLACK & TAN COONHOUND (BLACK & TAN COONHOUND)', 'dog', false),
  ('ABH', 'AMERICAN BLUE GASCON HOUND (BIG N BLUE)', 'dog', false),
  ('abo', 'American Bobtail', 'cat', false),
  ('ABT', 'AMERICAN BULL TERRIER', 'dog', false),
  ('AMB', 'AMERICAN BULLDOG (OLD ENGLISH WHITE)', 'dog', false),
  ('ACL', 'AMERICAN CURL LONGHAIR', 'cat', false),
  ('ACS', 'AMERICAN CURL SHORTHAIR', 'cat', false),
  ('AME', 'AMERICAN ESKIMO (TOY,MIN,STAN)', 'dog', false),
  ('AMF', 'AMERICAN FOXHOUND', 'dog', false),
  ('AHT', 'AMERICAN HAIRLESS TERRIER', 'dog', false),
  ('PIT', 'AMERICAN PIT BULL TERRIER (PIT BULL TERRIER)', 'dog', false),
  ('ASH', 'AMERICAN SHORTHAIR', 'cat', false),
  ('AST', 'AMERICAN STAFFORDSHIRE TERRIER', 'dog', false),
  ('AWS', 'AMERICAN WATER SPANIEL', 'dog', false),
  ('AWH', 'AMERICAN WIREHAIR', 'cat', false),
  ('ANS', 'ANATOLIAN SHEPHERD DOG (ANATOLIAN KARABASH DOG)', 'dog', false),
  ('APM', 'APPENDZELLER ( APPENZELL MOUNTAIN DOG)', 'dog', false),
  ('ARM', 'ARMANDT (EGYPTIAN SHEPDOG)', 'dog', false),
  ('ASM', 'Austraiian Shepard, Minature', 'dog', false),
  ('ACD', 'AUSTRALIAN CATTLE DOG (AUSTRALIAN HEELER OR BLUE HEELER)', 'dog', false),
  ('AUK', 'AUSTRALIAN KELPIE (KELPIE, BARB)', 'dog', false),
  ('AUS', 'AUSTRALIAN SHEPHERD', 'dog', false),
  ('AUT', 'AUSTRALIAN TERRIER', 'dog', false),
  ('ASP', 'AUSTRIAN SHORTHAIRED PINSCHER', 'dog', false),
  ('AZA', 'AZAWAKH (TUAREG SLOUGHI)', 'dog', false),
  ('BAL', 'BALINESE', 'cat', false),
  ('BAS', 'BASENJI (CONGO DOG)', 'dog', false),
  ('BSS', 'BASQUE SHEPHERD', 'dog', false),
  ('BAH', 'BASSET HOUND', 'dog', false),
  ('BEX', 'BEAGLE MIXED', 'dog', false),
  ('BEA', 'BEAGLE/ENGLISH BEAGLE', 'dog', false),
  ('BEC', 'BEARDED COLLIE', 'dog', false),
  ('BEU', 'BEAUCERON (BERGER DE BEAUCE)', 'dog', false),
  ('BED', 'BEDLINGTON TERRIER', 'dog', false),
  ('BEG', 'BELGIAN GRIFFONS (3 VARIETIES)', 'dog', false),
  ('BES', 'BELGIAN SHEEPDOG (GROENENDAEL)', 'dog', false),
  ('BEL', 'BELGIAN SHEEPDOG (LAEKEN)', 'dog', false),
  ('BEM', 'BELGIAN SHEEPDOG (MALINOIS)', 'dog', false),
  ('BET', 'BELGIAN SHEEPDOG (TERVUREN)', 'dog', false),
  ('BEN', 'BENGAL', 'cat', false),
  ('BER', 'BERGAMASCO', 'dog', false),
  ('BEP', 'BERGER DE PICARD (PICARDY SHEPHERD)', 'dog', false),
  ('BDP', 'BERGER DE PYRENEES (PYRENEAN SHEPHERD DOG)', 'dog', false),
  ('BMD', 'BERNESE MOUNTAIN DOG (BERNER SENNENHUND)', 'dog', false),
  ('BIF', 'BICHON FRISE', 'dog', false),
  ('BIL', 'BILLY', 'dog', false),
  ('BIR', 'BIRMAN', 'cat', false),
  ('BMC', 'BLACK MOUTH CUR (SOUTHERN CUR, YELLOW BLACK MOUTH CUR)', 'dog', false),
  ('BRT', 'BLACK RUSSIAN TERRIER (TERRIER NORI RUSSE)', 'dog', false),
  ('BDG', 'BLEUS DE GASCOGNE (SEVERAL VARIETIES)', 'dog', false),
  ('BLO', 'BLOODHOUND (ST. HUBERT HOUND)', 'dog', false),
  ('BLC', 'BLUETICK COONHOUND', 'dog', false),
  ('boe', 'Boerboel (South African Mastiff)', 'dog', false),
  ('BOL', 'BOLOGNESE (BICHON BOLOGNESE)', 'dog', false),
  ('BOM', 'BOMBAY', 'cat', false),
  ('BOC', 'BORDER COLLIE', 'dog', false),
  ('BOT', 'BORDER TERRIER', 'dog', false),
  ('BOR', 'BORZOI (RUSSIAN WOLFHOUND)', 'dog', false),
  ('BOS', 'BOSTON TERRIER', 'dog', false),
  ('BOF', 'BOUVIER DES FLANDRES (BELGIAN CATTLE DOG)', 'dog', false),
  ('BOX', 'BOXER', 'dog', false),
  ('BXX', 'BOXER MIXED', 'dog', false),
  ('BOY', 'BOYKIN SPANIEL', 'dog', false),
  ('BRA', 'BRAQUE (SEVERAL VARIETIES)', 'dog', false),
  ('BRI', 'BRIARD (BERGER DE BRIE)', 'dog', false),
  ('BSH', 'BRITISH SHORTHAIR', 'cat', false),
  ('BRS', 'BRITTANY (BRITTANY SPANIEL)', 'dog', false),
  ('BRG', 'BRUSSELS GRIFFON', 'dog', false),
  ('BUT', 'BULL TERRIER (COLORED & WHITE)', 'dog', false),
  ('BUX', 'BULLDOG MIXED', 'dog', false),
  ('BUL', 'BULLDOG, ENGLISH', 'dog', false),
  ('BUM', 'BULLMASTIFF', 'dog', false),
  ('BUR', 'BURMESE', 'cat', false),
  ('CAT', 'CAIRN TERRIER', 'dog', false),
  ('CAD', 'CANAAN DOG (KELEF K''NANNI)', 'dog', false),
  ('CCO', 'CANE CORSO (CORSO)', 'dog', false),
  ('CAP', 'CANIS PANTHER', 'dog', false),
  ('CAR', 'CAROLINA DOG', 'dog', false),
  ('chl', 'catahoula leopard dog', 'dog', false),
  ('CLD', 'CATAHOULA LEOPARD DOG (CATAHOULA CUR)', 'dog', false),
  ('CAS', 'CATALAN SHEEPDOG (CATALONIAN SHEPHERD)', 'dog', false),
  ('CAO', 'CAUCASIAN OWTCHARKA (CAUCASIAN SHEEPDOG)', 'dog', false),
  ('CKC', 'CAVALIER KING CHARLES SPANIEL', 'dog', false),
  ('CVP', 'CAVAPOO', 'dog', false),
  ('CET', 'CESKY TERRIER (BOHEMIAN TERRIER)', 'dog', false),
  ('CHX', 'CHARTREUX', 'cat', false),
  ('CBR', 'CHESAPEAKE BAY RETRIEVER', 'dog', false),
  ('CHI', 'CHIHUAHUA (SMOOTHHAIRED & LONGHAIRED)', 'dog', false),
  ('CIX', 'CHIHUAHUA MIXED', 'dog', false),
  ('CHC', 'CHINCHILLA', 'dog', false),
  ('CCD', 'CHINESE CRESTED DOG', 'dog', false),
  ('CFD', 'CHINESE FOO DOG', 'dog', false),
  ('CHN', 'CHINOOK', 'dog', false),
  ('CHO', 'CHOW CHOW', 'dog', false),
  ('CCX', 'CHOW CHOW MIXED', 'dog', false),
  ('CLS', 'CLUMBER SPANIEL', 'dog', false),
  ('CKP', 'COCKAPOO', 'dog', false),
  ('COR', 'COLLIE (ROUGH COLLIE OR SCOTCH COLLIE)', 'dog', false),
  ('COX', 'COLLIE MIXED', 'dog', false),
  ('COL', 'COLLIE SMOOTH', 'dog', false),
  ('CSH', 'COLORPOINT SHORTHAIR', 'cat', false),
  ('PAP', 'CONTINENTAL TOY SPANIEL (PAPILLON & PHALENE)', 'dog', false),
  ('COO', 'COONHOUND', 'dog', false),
  ('REX', 'CORNISH REX', 'cat', false),
  ('COT', 'COTON DE TULEAR', 'dog', false),
  ('COY', 'COYOTE', 'dog', false),
  ('CRS', 'CROATIAN SHEEPDOG (HRVASK,OUCAR)', 'dog', false),
  ('CCR', 'CURLY-COATED RETRIEVER', 'dog', false),
  ('CYM', 'CYMRIC', 'cat', false),
  ('DAR', 'DACHSHUND (LONGHAIRED & WIREHAIRED)', 'dog', false),
  ('dam', 'Dachshund (Miniature)', 'dog', false),
  ('DAC', 'DACHSHUND (SHORTHAIRED)', 'dog', false),
  ('DCX', 'DACHSHUND MIXED', 'dog', false),
  ('DAS', 'DACHSHUND, SMOOTH', 'dog', false),
  ('DAL', 'DALMATIAN', 'dog', false),
  ('DAX', 'DALMATIAN MIXED', 'dog', false),
  ('DDT', 'DANDIE DINMONT TERRIER', 'dog', false),
  ('DEX', 'DEVON REX', 'cat', false),
  ('DIN', 'DINGO (AUSTRALIAN NATIVE DOG)', 'dog', false),
  ('DOB', 'DOBERMAN PINSCHER', 'dog', false),
  ('DPX', 'DOBERMAN PINSCHER MIXED', 'dog', false),
  ('DOA', 'DOGO ARGENTINO (ARGENTINIAN MASTIFF)', 'dog', false),
  ('DDB', 'Dogue De Bordeaux', 'dog', false),
  ('DLH', 'DOMESTIC LONGHAIR', 'cat', false),
  ('DMH', 'DOMESTIC MEDIUMHAIR', 'cat', false),
  ('DSH', 'DOMESTIC SHORTHAIR', 'cat', false),
  ('DUT', 'DUTCH SHEPHERD ( SHORTHAIRED & ROUGHHAIRED)', 'dog', false),
  ('MAU', 'EGYPTIAN MAU', 'cat', false),
  ('ECS', 'ENGLISH COCKER SPANIEL (COCKER SPANIEL)', 'dog', false),
  ('ENF', 'ENGLISH FOXHOUND', 'dog', false),
  ('ENS', 'ENGLISH SETTER', 'dog', false),
  ('END', 'ENGLISH SHEPHERD', 'dog', false),
  ('ESS', 'ENGLISH SPRINGER SPANIEL', 'dog', false),
  ('ETS', 'ENGLISH TOY SPANIEL (KING CHARLES SPANIEL)', 'dog', false),
  ('ESG', 'ENTELBUCHER (ENTLEBUCHER SENNENHUND)', 'dog', false),
  ('ESK', 'ESKIMO DOG (HUSKY, CANADIAN ESKIMO DOG', 'dog', false),
  ('EUR', 'EURASIEN (EURASIER)', 'dog', false),
  ('EXL', 'EXOTIC LONGHAIR', 'cat', false),
  ('ESH', 'EXOTIC SHORTHAIR', 'cat', false),
  ('FST', 'FEIST TERRIER', 'dog', false),
  ('FEL', 'FELINE', 'cat', false),
  ('FIS', 'FIELD SPANIEL', 'dog', false),
  ('FIB', 'FILA BRASILEIRO (BRASILIAN MASTIFF)', 'dog', false),
  ('FIH', 'FINNISH HOUND (SUOMENAJOKOIRA)', 'dog', false),
  ('FSP', 'FINNISH SPITZ', 'dog', false),
  ('FCR', 'FLAT COATED RETRIEVER', 'dog', false),
  ('FOX', 'FOX TERRIER (SMOOTH)', 'dog', false),
  ('FWH', 'FOX TERRIER WIREHAIRED', 'dog', false),
  ('FRB', 'FRENCH BULLDOG', 'dog', false),
  ('FRM', 'FRENCH MASTIFF (DOGUE DE BOURDEAUX)', 'dog', false),
  ('FRP', 'FRENCH POODLE', 'dog', false),
  ('GHT', 'GERMAN HUNT TERRIER (JAGDTERRIER)', 'dog', false),
  ('GEP', 'GERMAN PINSCHER (STANDARD PINSCHER)', 'dog', false),
  ('GSD', 'GERMAN SHEPHERD DOG', 'dog', false),
  ('GSX', 'GERMAN SHEPHERD MIXED', 'dog', false),
  ('GSP', 'GERMAN SHORTHAIRED POINTER', 'dog', false),
  ('GEW', 'GERMAN SPANIEL (WACHTELHUND)', 'dog', false),
  ('GES', 'GERMAN SPITZ (SEVERAL VARIETIES)', 'dog', false),
  ('GWP', 'GERMAN WIREHAIRED POINTER (DRAHTHAR)', 'dog', false),
  ('GIT', 'GLEN OF IMAAL TERRIER', 'dog', false),
  ('GOR', 'GOLDEN RETRIEVER', 'dog', false),
  ('gld', 'goldendoodle (golden retriever-poodle)', 'dog', false),
  ('GOS', 'GORDEN SETTER', 'dog', false),
  ('GRD', 'GREAT DANE', 'dog', false),
  ('GDX', 'GREAT DANE MIXED', 'dog', false),
  ('GRP', 'GREAT PYRENEES (PYRENEAN MOUNTAIN DOG)', 'dog', false),
  ('GSM', 'GREATER SWISS MOUNTAIN DOG', 'dog', false),
  ('GRN', 'GREENLAND DOG', 'dog', false),
  ('GRE', 'GREYHOUND', 'dog', false),
  ('GEV', 'GRIFFIN VERDEENS (SEVERAL VARIETIES)', 'dog', false),
  ('DOG', 'GUARD DOG', 'dog', true),
  ('GD', 'GUARD DOG', 'dog', false),
  ('HAH', 'HANOVERIAN HOUND', 'dog', false),
  ('HAR', 'HARRIER', 'dog', false),
  ('HVB', 'HAVANA BROWN', 'cat', false),
  ('HAV', 'HAVANESE (HAVANA SILK DOG)', 'dog', false),
  ('HFD', 'HAWAIIAN FOI DOG', 'dog', false),
  ('HIM', 'HIMALAYAN', 'cat', false),
  ('HOU', 'HOUND', 'dog', false),
  ('HOX', 'HOUND MIXED', 'dog', false),
  ('HOV', 'HOVAWART', 'dog', false),
  ('HUG', 'HUNGARIAN GREYOUND (MAGYAR AGAR)', 'dog', false),
  ('hux', 'Husky Mix', 'dog', false),
  ('IBH', 'IBIZAN HOUND (LONGHAIRED, SHORTHAIRED, WIREHAIRED)', 'dog', false),
  ('ICE', 'ICELAND DOG (ICELANDIC SHEEPDOG, ICELANDIC SPITZ)', 'dog', false),
  ('ILS', 'ILLYRIAN SHEEPDOG', 'dog', false),
  ('INH', 'INCA HAIRLESS DOG (PERUVIAN HAIRLESS DOG)', 'dog', false),
  ('IRI', 'IRISH RED & WHITE SETTER', 'dog', false),
  ('IRS', 'IRISH SETTER', 'dog', false),
  ('IRT', 'IRISH TERRIER', 'dog', false),
  ('IWS', 'IRISH WATER SPANIEL', 'dog', false),
  ('IRW', 'IRISH WOLFHOUND', 'dog', false),
  ('ISH', 'ISTRIAN HOUND (SMOOTHHAIRED & WIREHAIRED)', 'dog', false),
  ('ITG', 'ITALIAN GREYHOUND (BRACCO ITALIANO)', 'dog', false),
  ('ITH', 'ITALIAN HOUND', 'dog', false),
  ('ITP', 'ITALIAN POINTER', 'dog', false),
  ('JRT', 'JACK RUSSELL TERRIER', 'dog', false),
  ('JAB', 'JAPANESE BOBTAIL', 'cat', false),
  ('JAS', 'JAPANESE CHIN (JAPANESE SPANIEL)', 'dog', false),
  ('JSP', 'JAPANESE SPITZ', 'dog', false),
  ('JTE', 'JAPANESE TERRIER (NIPPON TERRIER)', 'dog', false),
  ('JAV', 'JAVANESE', 'cat', false),
  ('JIN', 'JINDO (KOREAN JINDO)', 'dog', false),
  ('JUH', 'JURA HOUND (BRUNO JURA CAUFHUND)', 'dog', false),
  ('KAD', 'KANGAROO DOG (AUSTRALIAN GREYHOUND)', 'dog', false),
  ('KAN', 'KANGEL DOG (KARABASH)', 'dog', false),
  ('KBD', 'KARELIAN BEAR DOG', 'dog', false),
  ('KAS', 'KARST SHEEPDOG (ISTRIAN SHEEPDOG, KRASKY OVCAR)', 'dog', false),
  ('KAH', 'KASHMIR', 'cat', false),
  ('KEE', 'KEESHOND (WOLFSPITZ)', 'dog', false),
  ('KEX', 'KEESHOND MIXED', 'dog', false),
  ('KEN', 'KENGHIS PANTHIS', 'dog', false),
  ('KEB', 'KERRY BEAGLE (POCADAN)', 'dog', false),
  ('KBT', 'KERRY BLUE TERRIER (IRISH BLUE TERRIER)', 'dog', false),
  ('KOK', 'KOKONI (SMALL GREEK DOMESTIC DOG)', 'dog', false),
  ('KOM', 'KOMONDOR', 'dog', false),
  ('KON', 'KONGAL', 'dog', false),
  ('KOR', 'KORAT', 'cat', false),
  ('KUV', 'KUVASZ', 'dog', false),
  ('KYI', 'KYI LEO', 'dog', false),
  ('KYU', 'KYUSHU', 'dog', false),
  ('LAX', 'LAB MIX', 'dog', false),
  ('LBD', 'LABRADOODLE', 'dog', false),
  ('LAB', 'LABRADOR RETRIEVER', 'dog', false),
  ('LAE', 'LAEKINOIS', 'dog', false),
  ('LAG', 'LAGOTTO ROMAGNOLO(ITALIAN WATER DOG)', 'dog', false),
  ('LAT', 'LAKELAND TERRIER', 'dog', false),
  ('LAN', 'LANCASHIRE HEELER', 'dog', false),
  ('LAH', 'LAPPHUND (SWEDISH & FINNISH)', 'dog', false),
  ('LAP', 'LAPPONIAN HERDER (LAPLAND RAINDEER DOG, LAPINPOROKOIRA)', 'dog', false),
  ('LEO', 'LEONBERGER', 'dog', false),
  ('LEC', 'LEOPARD CUR (LEOPARD TREE DOG)', 'dog', false),
  ('LHA', 'LHASA APSO (TIBETAN APSO)', 'dog', false),
  ('LOW', 'LOWCHEN (LITTLE LION DOG OR PETIT CHIN)', 'dog', false),
  ('LUN', 'LUNDEHUND (NORWEGIAN PUFFIN DOG)', 'dog', false),
  ('MCC', 'MAINE COON', 'cat', false),
  ('MAA', 'MALAYAN', 'dog', false),
  ('MAL', 'MALTESE', 'dog', false),
  ('MAY', 'MALTESE & YORKIE', 'dog', false),
  ('MAP', 'MALTIPOO', 'dog', false),
  ('MAT', 'MANCHESTER TERRIER (STANDARD & TOY)', 'dog', false),
  ('MAX', 'MANX', 'cat', false),
  ('MAR', 'MAREMMA SHEEPDOG', 'dog', false),
  ('MAS', 'MASTIFF (OLD ENGLISH MASTIFF)', 'dog', false),
  ('MSX', 'MASTIFF MIXED', 'dog', false),
  ('hai', 'mexican hairless', 'dog', false),
  ('MBD', 'Minature Bernese Mountain Dog', 'dog', false),
  ('MBT', 'MINIATURE BULL TERRIER', 'dog', false),
  ('MPI', 'MINIATURE PINSCHER', 'dog', false),
  ('MIX', 'MIXED BREED', 'dog', false),
  ('MXC', 'MIXED BREED, CAT', 'cat', false),
  ('MOW', 'MOSCOW WATCHDOG', 'dog', false),
  ('MOC', 'MOUNTAIN CUR', 'dog', false),
  ('MUD', 'MUDI', 'dog', false),
  ('MUV', 'MUENSTERLANDER VORSETHHUND (LARGE & SMALL)', 'dog', false),
  ('NAI', 'NATIVE AMERICAN INDIAN', 'dog', false),
  ('NEM', 'NEOPOLITAN MASTIFF', 'dog', false),
  ('NGS', 'NEW GUINEA SINGING DOG', 'dog', false),
  ('NEW', 'NEWFOUNDLAND', 'dog', false),
  ('NEX', 'NEWFOUNDLAND MIXED', 'dog', false),
  ('NOT', 'NORFOLK TERRIER', 'dog', false),
  ('NAS', 'NORTH AMERICAN SHEPHERD', 'dog', false),
  ('NOE', 'NORWEGIAN ELKHOUND (NORSK ELGHUND,BLACK & GRAY)', 'dog', false),
  ('NFC', 'NORWEGIAN FOREST', 'cat', false),
  ('NOR', 'NORWEIGAN BUHUND (NORSK BUHUND, NORWEIGIAN SHEEPDOG)', 'dog', false),
  ('NOW', 'NORWICH TERRIER', 'dog', false),
  ('NSR', 'NOVA SCOTIA DUCK TOLLING RETRIEVER', 'dog', false),
  ('OCI', 'OCICAT', 'cat', false),
  ('OES', 'OLD ENGLISH SHEEPDOG (BOBTAIL)', 'dog', false),
  ('OSX', 'OLD ENGLISH SHEEPDOG MIXED', 'dog', false),
  ('OLH', 'ORIENTAL LONGHAIR', 'cat', false),
  ('OSH', 'ORIENTAL SHORTHAIR', 'cat', false),
  ('OTH', 'OTTER HOUND', 'dog', false),
  ('PAT', 'PATTERDALE TERRIER', 'dog', false),
  ('FET', 'PATTERDALE TERRIER (BLACK FELL TERRIER)', 'dog', false),
  ('PKP', 'PEKEPOO', 'dog', false),
  ('PEK', 'PEKINESE', 'dog', false),
  ('PEX', 'PEKINGNESE MIXED', 'dog', false),
  ('PER', 'PERSIAN', 'cat', false),
  ('PRX', 'PERSIAN MIXED', 'cat', false),
  ('PIO', 'PERUVIAN INCA ORCHID (MOONFLOWER DOG)', 'dog', false),
  ('PBC', 'PETRIL BASSETT GRIFFON', 'dog', false),
  ('PHA', 'PHAROAH HOUND', 'dog', false),
  ('PBX', 'PIT BULL MIXED', 'dog', false),
  ('PLH', 'PLOTT HOUND', 'dog', false),
  ('POD', 'PODENGO', 'dog', false),
  ('POI', 'POINTER (ENGLISH POINTER)', 'dog', false),
  ('PIX', 'POINTER MIXED', 'dog', false),
  ('PON', 'POITEVIN (HAUT-POITOU)', 'dog', false),
  ('PLS', 'POLISH LOWLAND SHEEPDOG', 'dog', false),
  ('POM', 'POMERANIAN', 'dog', false),
  ('PMX', 'POMERANIAN MIXED', 'dog', false),
  ('POO', 'POODLE', 'dog', false),
  ('PDM', 'POODLE (MINIATURE)', 'dog', false),
  ('POS', 'POODLE (STANDARD)', 'dog', false),
  ('POT', 'POODLE (TOY)', 'dog', false),
  ('POX', 'POODLE MIXED', 'dog', false),
  ('PWD', 'PORTUGUESE WATER DOG (CAO DE AGUA)', 'dog', false),
  ('PRE', 'PRESA CANARIO (PRESA)', 'dog', false),
  ('PUG', 'PUG (MOPS, CARLIN)', 'dog', false),
  ('PUX', 'PUG MIXED', 'dog', false),
  ('PUL', 'PULI', 'dog', false),
  ('PUM', 'PUMI', 'dog', false),
  ('PYM', 'PYRENEAN MASTIFF', 'dog', false),
  ('PYS', 'PYRENEAN SHEEPDOG', 'dog', false),
  ('RAG', 'RAGDOLL', 'cat', false),
  ('RAT', 'RAT TERRIER (FEIST)', 'dog', false),
  ('REC', 'REDBONE COONHOUND', 'dog', false),
  ('RET', 'RETRIEVER', 'dog', false),
  ('RTX', 'RETRIEVER MIXED', 'dog', false),
  ('RHR', 'RHODESIAN RIDGEBACK (AFRICAN LION DOG)', 'dog', false),
  ('ROT', 'ROTTWEILER', 'dog', false),
  ('ROX', 'ROTTWEILER MIXED', 'dog', false),
  ('RCP', 'RUFF COATED POINTER', 'dog', false),
  ('RUB', 'RUSSIAN BLUE', 'cat', false),
  ('STB', 'SAINT BERNARD (LONG-HAIRED & SHORT-HAIRED)', 'dog', false),
  ('SBX', 'SAINT BERNARD MIXED', 'dog', false),
  ('SAL', 'SALUKI (PERSIAN GREYHOUND)', 'dog', false),
  ('SAM', 'SAMOYED', 'dog', false),
  ('SAX', 'SAMOYED MIXED', 'dog', false),
  ('SAN', 'SANSHU DOG', 'dog', false),
  ('SAR', 'SARPLANINAC (YUGOSLAV SHEPERD)', 'dog', false),
  ('SAV', 'SAVANNAH', 'cat', false),
  ('DUS', 'SCHAPENDOES (DUTCH SHEEPDOG)', 'dog', false),
  ('SPK', 'SCHIPPERKE', 'dog', false),
  ('SCH', 'SCHNAUZER', 'dog', false),
  ('SCX', 'SCHNAUZER MIXED', 'dog', false),
  ('SCG', 'SCHNAUZER, GIANT', 'dog', false),
  ('SCM', 'SCHNAUZER, MINIATURE', 'dog', false),
  ('SCS', 'SCHNAUZER, STANDARD', 'dog', false),
  ('SCD', 'SCOTTISH DEERHOUND (DEERHOUND)', 'dog', false),
  ('SFL', 'SCOTTISH FOLD LONGHAIR', 'cat', false),
  ('SFS', 'SCOTTISH FOLD SHORTHAIR', 'cat', false),
  ('SCT', 'SCOTTISH TERRIER', 'dog', false),
  ('SEA', 'SEALYHAM TERRIER', 'dog', false),
  ('SET', 'SETTER', 'dog', false),
  ('SEX', 'SETTER MIXED', 'dog', false),
  ('CHS', 'SHAR-PEI (CHINESE FIGHTING DOG)', 'dog', false),
  ('SHE', 'SHEPHERD', 'dog', false),
  ('SHS', 'SHETLAND SHEEPDOG (SHELTIE)', 'dog', false),
  ('SHI', 'SHIBU INU', 'dog', false),
  ('SHT', 'SHIH TZU (CHRYSANTHEMUM)', 'dog', false),
  ('KAI', 'SHIKA INU (KISHU KAI DOG)', 'dog', false),
  ('SSH', 'SHILOH SHEPHERD', 'dog', false),
  ('SIA', 'SIAMESE', 'cat', false),
  ('SIX', 'SIAMESE MIXED', 'cat', false),
  ('SIB', 'SIBERIAN', 'cat', false),
  ('SHX', 'SIBERIAN HUSKY MIXED', 'dog', false),
  ('HUS', 'SIBERIAN HUSKY/ARTIC HUSKY', 'dog', false),
  ('SIT', 'SILKY TERRIER (AUSTRIALIAN SILKY TERRIER)', 'dog', false),
  ('SIN', 'SINGAPURA', 'cat', false),
  ('SKT', 'SKYE TERRIER', 'dog', false),
  ('SLO', 'SLOUGHI (ARABIAN GREYHOUND)', 'dog', false),
  ('SLT', 'SLOVAK CUVAC (SLOVENSKY TCHOUVATCH)', 'dog', false),
  ('SNO', 'SNOWSHOE', 'cat', false),
  ('SCW', 'SOFT COATED WHEATEN TERRIER', 'dog', false),
  ('SOM', 'SOMALI', 'cat', false),
  ('SPA', 'SPANIEL', 'dog', false),
  ('SPX', 'SPANIEL MIXED', 'dog', false),
  ('SPM', 'SPANISH MASTIFF', 'dog', false),
  ('SPH', 'SPHYNX', 'cat', false),
  ('SPI', 'SPINONE ITALIANO (ITALIAN COARSEHAIRED POINTER)', 'dog', false),
  ('STA', 'STABYHOUN', 'dog', false),
  ('SBT', 'STAFFORDSHIRE BULL TERRIER', 'dog', false),
  ('STS', 'STEPHENS STOCK (STEPHENS CUR)', 'dog', false),
  ('SUS', 'SUSSEX SPANIEL', 'dog', false),
  ('SWE', 'SWEDISH ELKHOUND', 'dog', false),
  ('SWS', 'SWEDISH SHEPERD', 'dog', false),
  ('SWV', 'Swedish Vallhund', 'dog', false),
  ('TBD', 'TAHLTAN BEAR DOG', 'dog', false),
  ('TAT', 'TATRA JANTHUND MOUNTAIN SHEEPDOG (OWCZAREK PODLHALANSKI)', 'dog', false),
  ('TEY', 'TEA CUP YORKSHIRE TERRIER', 'dog', false),
  ('TEL', 'TELOMIAN', 'dog', false),
  ('TER', 'TERRIER', 'dog', false),
  ('TEX', 'TERRIER MIXED', 'dog', false),
  ('TRS', 'TERRIER, SILKY', 'dog', false),
  ('THL', 'TEXAS HEELER', 'dog', false),
  ('TIM', 'TIBETAN MASTIFF', 'dog', false),
  ('TIS', 'TIBETAN SPANIEL', 'dog', false),
  ('TBT', 'TIBETAN TERRIER (DHOKHI APSO)', 'dog', false),
  ('TOK', 'TONKINESE', 'cat', false),
  ('TOI', 'TOSA INU (TOSA KEN)', 'dog', false),
  ('TFT', 'TOY FOX TERRIER (AMER TOY)', 'dog', false),
  ('TOY', 'TOY TERRIER', 'dog', false),
  ('TBH', 'TRANSYLVANIAN HOUND (SHORT & TALL)', 'dog', false),
  ('TWC', 'TREEING WALKER COONHOUND', 'dog', false),
  ('TRH', 'TRIGG HOUND', 'dog', false),
  ('TUA', 'TURKISH ANGORA', 'cat', false),
  ('TUV', 'TURKISH VAN', 'cat', false),
  ('TYH', 'TYROLEAN BRACKE (TYROLEAN HOUND)', 'dog', false),
  ('UNK', 'UNKNOWN', 'both', false),
  ('VAL', 'VALEE SHEEPDOG (POLSKI OWCZAREK NIZINNY)', 'dog', false),
  ('VIB', 'VICTORIAN BULLDOG', 'dog', false),
  ('VIZ', 'VIZSLA (SMOOTHHAIRED & WIREHAIRED)(MAGYAR VIZSLA)', 'dog', false),
  ('WAL', 'WALKER HOUND', 'dog', false),
  ('WEI', 'WEIMARANER', 'dog', false),
  ('WEX', 'WEIMARANER MIXED', 'dog', false),
  ('WEC', 'WELSH CORGI', 'dog', false),
  ('WCX', 'WELSH CORGI MIXED', 'dog', false),
  ('WCC', 'WELSH CORGI, CARDIGAN', 'dog', false),
  ('WCP', 'WELSH CORGI, PEMBROKE', 'dog', false),
  ('WSP', 'WELSH SPRINGER SPANIEL', 'dog', false),
  ('WET', 'WELSH TERRIER', 'dog', false),
  ('WHW', 'WEST HIGHLAND WHITE TERRIER', 'dog', false),
  ('WEH', 'WETTERHOUN (OTTERH0UN OR DUTCH SPANIEL)', 'dog', false),
  ('WHI', 'WHIPPET', 'dog', false),
  ('WHX', 'WHIPPET MIXED', 'dog', false),
  ('WPG', 'WIREHAIRED POINTING GRIFFON', 'dog', false),
  ('WOL', 'WOLF', 'dog', false),
  ('WOX', 'WOLF MIX', 'dog', false),
  ('XOL', 'XOLOITZCUINTLIS (MEXICAN HAIRLESS)(TOY,MIN,STAN)', 'dog', false),
  ('YRP', 'YORKIE & POODLE', 'dog', false),
  ('YRK', 'YORKSHIRE TERRIER', 'dog', false)
on conflict (code) do update set name = excluded.name, species = excluded.species, hidden = excluded.hidden;

insert into public.ace_colors (code, name) values
  ('AAA', 'UNKNOWN COLOR'),
  ('ALB', 'ALBINO'),
  ('AMB', 'AMBER'),
  ('APR', 'APRICOT'),
  ('AUB', 'AUBURN'),
  ('B&G', 'BLACK & GREY'),
  ('B&S', 'BLACK & SILVER'),
  ('B&T', 'BLACK & TAN'),
  ('B&W', 'BLACK & WHITE'),
  ('BBG', 'BLACK & BEIGE'),
  ('BBI', 'BROWN/BLACK/WHITE'),
  ('BBR', 'BLACK & BROWN'),
  ('BBW', 'BLACK/BROWN/WHI'),
  ('BDW', 'BRINDLE/WHITE'),
  ('BEL', 'BELTON'),
  ('BGE', 'BEIGE'),
  ('BGR', 'Blue & Gray'),
  ('BIC', 'BI-COLOR'),
  ('BIS', 'BISCUIT'),
  ('BLC', 'BLUE CREAM'),
  ('BLE', 'BLENHEIM'),
  ('BLF', 'BLACK & FAWN'),
  ('BLG', 'BLUE & GOLD'),
  ('BLK', 'BLACK'),
  ('BLM', 'BLUE MERLE'),
  ('BLO', 'BLONDE'),
  ('BLP', 'BLUE POINT'),
  ('BLT', 'BLACK TIGER'),
  ('BLU', 'BLUE'),
  ('BRB', 'BROWN & BLACK'),
  ('BRI', 'BRINDLE'),
  ('BRN', 'BROWN'),
  ('BRO', 'BRONZE'),
  ('BRR', 'BROWN & RED'),
  ('BRT', 'BROWN & TAN'),
  ('BRW', 'BROWN & WHITE'),
  ('BTK', 'BLUETICK'),
  ('BTS', 'BUTTERSCOTCH'),
  ('BTW', 'BLACK/TAN/WHI'),
  ('BUC', 'BUFF & CREAM'),
  ('BUF', 'BUFF'),
  ('BUW', 'BLUE AND WHITE'),
  ('BXX', 'BOXER MIXED'),
  ('CAL', 'CALICO'),
  ('CAM', 'CAMEO'),
  ('CAR', 'CARMEL'),
  ('CAW', 'Calico & White'),
  ('CCP', 'CHOCOLATE POINT'),
  ('CHI', 'CHINCHILLA'),
  ('CHO', 'CHOCOLATE'),
  ('CHP', 'CHAMPAGNE'),
  ('CHR', 'CHARCOAL'),
  ('CHS', 'CHESTNUT'),
  ('CIN', 'CINNAMON'),
  ('COC', 'COCOA'),
  ('COP', 'COPPER'),
  ('COW', 'Chocolate&White'),
  ('CRB', 'CREAM & BLACK'),
  ('CRM', 'CREAM'),
  ('CRT', 'CREAM & TABBY'),
  ('CRW', 'CREAM&WHITE'),
  ('DAP', 'DAPPLE'),
  ('DRK', 'DARK'),
  ('FLA', 'FLAME'),
  ('FWB', 'FAWN & BLACK'),
  ('FWN', 'FAWN'),
  ('FWW', 'Fawn & White'),
  ('GBR', 'GOLDEN BROWN'),
  ('GIN', 'GINGER'),
  ('GIW', 'GINGER & WHITE'),
  ('GOL', 'GOLDEN'),
  ('GRB', 'GREY & BLACK'),
  ('GRI', 'GRIZZLE'),
  ('GRO', 'GREY & ORANGE'),
  ('GRP', 'GREY AND PEACH'),
  ('GRW', 'GREY & WHITE'),
  ('GRY', 'GREY'),
  ('GTI', 'GREY TIGER'),
  ('GWB', 'Grey,White and Black'),
  ('HAR', 'HARLEQUIN'),
  ('HAZ', 'HAZEL'),
  ('HON', 'HONEY'),
  ('LEM', 'LEMON'),
  ('LGT', 'LIGHT'),
  ('LIL', 'LILAC'),
  ('LIP', 'LILAC POINT'),
  ('LIV', 'LIVER'),
  ('LVW', 'LIVER & WHITE'),
  ('LYP', 'LYNX POINT'),
  ('MAH', 'MAHOGANY'),
  ('MAR', 'MARBLE'),
  ('MER', 'MERLE'),
  ('MUL', 'MULTI COLOR'),
  ('OAT', 'OATMEAL'),
  ('ORB', 'BLACK & ORANGE'),
  ('ORN', 'ORANGE'),
  ('ORS', 'ORANGE/SABLE'),
  ('ORT', 'ORANGE TIGER'),
  ('ORW', 'ORANGE & WHITE'),
  ('PAR', 'PARTI COLOR'),
  ('PEA', 'PEACH'),
  ('PIE', 'PIED'),
  ('PIN', 'PINTO'),
  ('Pnk', 'Pink'),
  ('POI', 'POINT'),
  ('R&B', 'RED & BLACK'),
  ('R&W', 'RED & WHITE'),
  ('RBL', 'RUST & BLACK'),
  ('RBR', 'RED & BROWN'),
  ('RED', 'RED'),
  ('ROA', 'ROAN'),
  ('ROP', 'ROSE POINT'),
  ('RUB', 'RUBY'),
  ('RUD', 'RUDDY'),
  ('RUS', 'RUST'),
  ('RUW', 'RUST/WHITE'),
  ('S&P', 'SALT & PEPPER'),
  ('SAN', 'SANDY'),
  ('SBL', 'SABLE'),
  ('SBW', 'SABLE & WHITE'),
  ('SEA', 'SEAL POINT'),
  ('SED', 'SEDGE/DEAD GRASS'),
  ('SES', 'SESAME'),
  ('SHA', 'SHADED'),
  ('SIL', 'SILVER'),
  ('SMO', 'SMOKE'),
  ('SPO', 'SPOTTED'),
  ('STA', 'SILVER TABBY'),
  ('STB', 'STRAWBERRY BLONDE`'),
  ('STR', 'STRIPED'),
  ('T&B', 'TAN & BLACK'),
  ('T&G', 'TAN AND GREY'),
  ('T&W', 'TAN & WHITE'),
  ('TAB', 'TABBY'),
  ('TAN', 'TAN'),
  ('TAO', 'ORANGE TABBY'),
  ('tau', 'taupe'),
  ('TAW', 'TAWNY'),
  ('TBR', 'BROWN TABBY'),
  ('TGR', 'GREY TABBY'),
  ('TIB', 'TIGER BLACK'),
  ('TIC', 'TICKED'),
  ('TIG', 'TIGER'),
  ('TMA', 'MACKERAL TABBY'),
  ('TOR', 'TORTOISESHELL'),
  ('TRG', 'GRYTAB'),
  ('TRI', 'TRI COLOR'),
  ('TTB', 'TIGER STRIPE/BLACK'),
  ('TUX', 'TUXEDO'),
  ('WBE', 'WHITE & BEIGE'),
  ('WBL', 'WHITE & BLACK'),
  ('WBR', 'WHITE & BROWN'),
  ('WGO', 'WHT/GRY/ORNG'),
  ('WGR', 'WHITE & GRAY'),
  ('WGY', 'WHITE & GREY'),
  ('WHB', 'WHEAT AND BLACK'),
  ('WHE', 'WHEATEN'),
  ('WHG', 'WHITE & GOLD'),
  ('WHI', 'WHITE'),
  ('WHL', 'WHITE & LIVER'),
  ('WOR', 'WHITE & ORANGE'),
  ('WOT', 'WHITE/ORANGE TI'),
  ('WTI', 'WHITE TIGER'),
  ('WTN', 'WHITE & TAN'),
  ('YEL', 'YELLOW')
on conflict (code) do update set name = excluded.name;

alter table public.pets add column if not exists ace_breed_code text references public.ace_breeds (code) on delete set null;
alter table public.pets add column if not exists ace_color_code text references public.ace_colors (code) on delete set null;
alter table public.pets add column if not exists ace_confirmed boolean not null default false;
alter table public.pets add column if not exists ace_confirmed_at timestamptz;

-- Text made comparable: no accents, upper case, "and"/"with"/"y"/"con"/slashes/commas become "&",
-- GRAY becomes GREY, spaces tidied. 'Black and white' and 'black/white' both become 'BLACK & WHITE'.
create or replace function public.ace_norm(t text)
returns text
language sql
stable
set search_path to 'public', 'pg_temp'
as $$
  select nullif(btrim(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(upper(public.unaccent(coalesce(t, ''))), '\s+(AND|WITH|Y|CON)\s+|[/,+]', ' & ', 'g'),
          '\mGRAY\M', 'GREY', 'g'),
        '(\s*&\s*)+', ' & ', 'g'),
      '\s+', ' ', 'g'),
    ' &'), '')
$$;

-- Best ACE breed code for what the owner typed, or null. Tries, in order: the code itself, the exact
-- name (with or without its part in brackets), a spelling learned from volunteers, "<breed> mix",
-- then the closest spelling. A cat with no match is guessed Domestic Shorthair.
create or replace function public.ace_guess_breed(txt text, sp text)
returns text
language plpgsql
stable
set search_path to 'public', 'extensions', 'pg_temp'
as $$
declare
  n text := public.ace_norm(txt);
  base text;
  c text;
begin
  if n is null then return null; end if;

  select b.code into c from ace_breeds b
  where not b.hidden and b.species in (sp, 'both')
    and (upper(b.code) = n
         or public.ace_norm(b.name) = n
         or public.ace_norm(regexp_replace(b.name, '\s*\(.*\)', '', 'g')) = n)
  order by (b.species = sp) desc
  limit 1;
  if c is not null then return c; end if;

  select a.code into c from ace_aliases a where a.kind = 'breed' and a.species = coalesce(sp, '') and a.alias = n;
  if c is not null then return c; end if;

  if n ~ '\m(MIX|MIXED|MIXTO|MIXTA|MESTIZO|MESTIZA|MUTT)\M' then
    base := regexp_replace(n, '\m(MIX|MIXED|MIXTO|MIXTA|MESTIZO|MESTIZA|MUTT|BREED)\M|\(.*\)|[^A-Z ]', '', 'g');
    base := btrim(regexp_replace(base, '\s+', ' ', 'g'));
    if base <> '' then
      select b.code into c from ace_breeds b
      where not b.hidden and b.species in (sp, 'both') and upper(b.name) ~ ' MIX(ED)?$'
        and similarity(regexp_replace(upper(b.name), ' MIX(ED)?$', ''), base) >= 0.5
      order by similarity(regexp_replace(upper(b.name), ' MIX(ED)?$', ''), base) desc
      limit 1;
      if c is not null then return c; end if;
    end if;
    return case when sp = 'cat' then 'MXC' else 'MIX' end;
  end if;

  select b.code into c from ace_breeds b
  where not b.hidden and b.species in (sp, 'both')
    and greatest(similarity(public.ace_norm(b.name), n),
                 similarity(public.ace_norm(regexp_replace(b.name, '\s*\(.*\)', '', 'g')), n)) >= 0.45
  order by greatest(similarity(public.ace_norm(b.name), n),
                    similarity(public.ace_norm(regexp_replace(b.name, '\s*\(.*\)', '', 'g')), n)) desc
  limit 1;
  if c is not null then return c; end if;

  if sp = 'cat' then return 'DSH'; end if;
  return null;
end;
$$;

-- Best ACE color code for what the owner typed, or null: code, exact name, learned spelling,
-- then the closest spelling.
create or replace function public.ace_guess_color(txt text)
returns text
language plpgsql
stable
set search_path to 'public', 'extensions', 'pg_temp'
as $$
declare
  n text := public.ace_norm(txt);
  c text;
begin
  if n is null then return null; end if;
  select k.code into c from ace_colors k where upper(k.code) = n or public.ace_norm(k.name) = n limit 1;
  if c is not null then return c; end if;
  select a.code into c from ace_aliases a where a.kind = 'color' and a.species = '' and a.alias = n;
  if c is not null then return c; end if;
  select k.code into c from ace_colors k
  where similarity(public.ace_norm(k.name), n) >= 0.5
  order by similarity(public.ace_norm(k.name), n) desc
  limit 1;
  return c;
end;
$$;

-- Keeps the guesses current while a pet is unconfirmed (new pets, edited breed or color).
-- A confirmed pet's codes are left alone.
create or replace function public.pets_ace_guess()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.ace_confirmed then return new; end if;
  if tg_op = 'INSERT' or new.breed is distinct from old.breed or new.species is distinct from old.species
     or new.ace_breed_code is null then
    new.ace_breed_code := public.ace_guess_breed(new.breed, new.species);
  end if;
  if tg_op = 'INSERT' or new.colors_markings is distinct from old.colors_markings or new.ace_color_code is null then
    new.ace_color_code := public.ace_guess_color(new.colors_markings);
  end if;
  return new;
end;
$$;

drop trigger if exists pets_ace_guess on public.pets;
create trigger pets_ace_guess
  before insert or update of breed, colors_markings, species, ace_confirmed on public.pets
  for each row execute function public.pets_ace_guess();

-- A volunteer confirms (or corrects) a pet's ACE codes at check-in. The owner's spellings are
-- remembered, so the next pet typed the same way is guessed right.
create or replace function public.ace_confirm(p_pet uuid, p_breed text, p_color text)
returns void
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
declare
  v_breed text;
  v_color text;
  v_species text;
begin
  if p_breed is null or p_color is null then raise exception 'Pick an ACE breed and color'; end if;
  select public.ace_norm(breed), public.ace_norm(colors_markings), coalesce(species, '')
    into v_breed, v_color, v_species
  from pets where id = p_pet;
  if not found then raise exception 'Pet not found'; end if;

  update pets set ace_breed_code = p_breed, ace_color_code = p_color, ace_confirmed = true, ace_confirmed_at = now()
  where id = p_pet;

  if v_breed is not null then
    insert into ace_aliases (kind, species, alias, code) values ('breed', v_species, v_breed, p_breed)
    on conflict (kind, species, alias) do update set code = excluded.code, updated_at = now();
  end if;
  if v_color is not null then
    insert into ace_aliases (kind, species, alias, code) values ('color', '', v_color, p_color)
    on conflict (kind, species, alias) do update set code = excluded.code, updated_at = now();
  end if;
end;
$$;

revoke execute on function public.ace_confirm(uuid, text, text) from public, anon;
grant execute on function public.ace_confirm(uuid, text, text) to authenticated;

-- Common spellings from our own records, to start with
insert into public.ace_aliases (kind, species, alias, code) values
  ('breed', 'cat', public.ace_norm('DSH'), 'DSH'),
  ('breed', 'cat', public.ace_norm('DOMESTIC SHORT HAIR'), 'DSH'),
  ('breed', 'cat', public.ace_norm('SHORT HAIR'), 'DSH'),
  ('breed', 'cat', public.ace_norm('SHORTHAIR'), 'DSH'),
  ('breed', 'cat', public.ace_norm('DOMESTIC'), 'DSH'),
  ('breed', 'cat', public.ace_norm('DOMESTIC LONG HAIR'), 'DLH'),
  ('breed', 'cat', public.ace_norm('LONG HAIR'), 'DLH'),
  ('breed', 'cat', public.ace_norm('DLH'), 'DLH'),
  ('breed', 'cat', public.ace_norm('DOMESTIC MEDIUM HAIR'), 'DMH'),
  ('breed', 'dog', public.ace_norm('YORKIE'), 'YRK'),
  ('breed', 'dog', public.ace_norm('SHITZU'), 'SHT'),
  ('breed', 'dog', public.ace_norm('SHIHTZU'), 'SHT'),
  ('breed', 'dog', public.ace_norm('PITBULL'), 'PIT'),
  ('breed', 'dog', public.ace_norm('PIT BULL'), 'PIT'),
  ('breed', 'dog', public.ace_norm('TERRIER, PIT BULL'), 'PIT'),
  ('breed', 'dog', public.ace_norm('HUSKY'), 'HUS'),
  ('breed', 'dog', public.ace_norm('SIBERIAN HUSKY'), 'HUS'),
  ('breed', 'dog', public.ace_norm('LAB'), 'LAB'),
  ('breed', 'dog', public.ace_norm('LABRADOR'), 'LAB'),
  ('breed', 'dog', public.ace_norm('GERMAN SHEPHERD'), 'GSD'),
  ('breed', 'dog', public.ace_norm('TERRIER, YORKSHIRE, YORKIE'), 'YRK'),
  ('breed', 'dog', public.ace_norm('TERRIER, YORKSHIRE'), 'YRK'),
  ('breed', 'dog', public.ace_norm('FRENCHIE'), 'FRB')
on conflict (kind, species, alias) do nothing;

-- Guess for every pet not yet confirmed
update public.pets
set ace_breed_code = public.ace_guess_breed(breed, species),
    ace_color_code = public.ace_guess_color(colors_markings)
where not ace_confirmed;
