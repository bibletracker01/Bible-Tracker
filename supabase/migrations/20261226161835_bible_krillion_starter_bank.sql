
with q as (
  insert into public.krillion_questions(slug,prompt,difficulty,category,explanation,scripture_refs,status,published_at)
  values
  ('resurrections','Vymenuj ľudí, ktorí boli v Biblii vzkriesení z mŕtvych.','hard','Udalosti a zázraky','V Biblii sa nachádza viacero príbehov o vzkriesení. Pri každej odpovedi je uvedený biblický text.','{"1 Kráľov 17:17–24","2 Kráľov 4:18–37","2 Kráľov 13:20–21","Marek 5:21–43","Lukáš 7:11–17","Ján 11","Skutky 9:36–42","Skutky 20:7–12","Matúš 27:52–53"}','published',now()),
  ('women-prophets','Vymenuj ženy, ktoré Biblia označuje za prorokyne alebo prorokujúce ženy.','medium','Biblické osoby','Otázka zahŕňa pomenované prorokyne aj skupinu prorokujúcich žien.','{"Exodus 15:20","Sudcov 4:4","2 Kráľov 22:14","Izaiáš 8:3","Lukáš 2:36–38","Skutky 21:8–9"}','published',now()),
  ('instruments','Vymenuj hudobné nástroje spomenuté v Biblii.','easy','Predmety a kultúra','Biblické texty spomínajú rôzne strunové, dychové aj bicie nástroje.','{"1 Mojžišova 4:21","Žalm 150","Daniel 3:5","1 Korinťanom 14:7"}','published',now()),
  ('fasting','Vymenuj osoby, ktoré sa v Biblii postili.','medium','Biblické osoby','Príklady individuálneho pôstu v Starom aj Novom zákone.','{"2 Mojžišova 34:28","2 Samuelova 12:16","Ester 4:16","Daniel 9:3","Nehemiáš 1:4","Matúš 4:2","Lukáš 2:37","Skutky 9:9","Skutky 10:30"}','published',now()),
  ('jesus-miracles','Vymenuj zázraky, ktoré vykonal Ježiš.','easy','Ježišov život a učenie','Príklady znamení a zázrakov opísaných v evanjeliách.','{"Ján 2:1–11","Marek 6:30–44","Marek 6:45–52","Marek 4:35–41","Ján 11","Marek 10:46–52","Marek 1:40–45","Marek 2:1–12","Marek 3:1–6","Lukáš 5:1–11"}','published',now()),
  ('imprisoned','Vymenuj biblické osoby, ktoré boli uväznené.','medium','Biblické osoby','Zahrnuté sú osoby, o ktorých väznení alebo uväznení hovorí biblický text.','{"1 Mojžišova 39:20","Jeremiáš 37:15","1 Kráľov 22:26–27","Matúš 14:3","Skutky 12:3–11","Skutky 16:23–40","Skutky 24:27"}','published',now()),
  ('judges','Vymenuj sudcov Izraela uvedených v knihe Sudcov.','hard','Biblická história','Ide o sudcov uvedených v biblickej knihe Sudcov, nie o rodokmene.','{"Sudcov 3:9–11","Sudcov 3:15–30","Sudcov 3:31","Sudcov 4:4–5","Sudcov 6–8","Sudcov 10:1–5","Sudcov 10:6–12:7","Sudcov 12:8–15","Sudcov 13–16"}','published',now()),
  ('tomb-women','Vymenuj ženy, ktoré prišli k Ježišovmu hrobu alebo boli pri ňom v deň vzkriesenia.','medium','Ježišov život a učenie','Evanjeliá uvádzajú viacero žien, ktoré prišli k hrobu alebo boli svedkami udalostí vzkriesenia.','{"Matúš 28:1","Marek 16:1","Lukáš 24:10","Ján 20:1"}','published',now()),
  ('blind-healed','Vymenuj ľudí alebo skupiny ľudí, ktorých Ježiš uzdravil zo slepoty.','medium','Udalosti a zázraky','Príklady uzdravení slepých v evanjeliách.','{"Matúš 9:27–31","Marek 8:22–26","Marek 10:46–52","Ján 9:1–7","Matúš 20:29–34"}','published',now()),
  ('risen-jesus','Vymenuj osoby alebo skupiny, ktorým sa zjavil vzkriesený Ježiš.','hard','Ježišov život a učenie','Nový zákon zaznamenáva viacero zjavení vzkrieseného Ježiša.','{"Ján 20:11–18","Matúš 28:8–10","Lukáš 24:13–35","Lukáš 24:34","Ján 20:19–29","Ján 21:1–14","1 Korinťanom 15:6–8","Skutky 9:3–6"}','published',now())
  on conflict(slug) do nothing
  returning id,slug
)
insert into public.krillion_answers(question_id,answer_text,aliases,answer_refs,initial_points)
select q.id,x.answer,x.aliases,x.refs,x.initial_points
from q
join lateral (
  select * from (values
    ('resurrections','Syn vdovy zo Sarepty',array[]::text[],array['1 Kráľov 17:17–24']::text[],10),
    ('resurrections','Syn šunamitskej ženy',array[]::text[],array['2 Kráľov 4:18–37']::text[],30),
    ('resurrections','Muž, ktorého hodili do Elizeovho hrobu',array[]::text[],array['2 Kráľov 13:20–21']::text[],70),
    ('resurrections','Jairova dcéra',array['dcéra Jaira']::text[],array['Marek 5:21–43']::text[],10),
    ('resurrections','Syn vdovy z Nain',array[]::text[],array['Lukáš 7:11–17']::text[],30),
    ('resurrections','Lazar',array['Lazarus']::text[],array['Ján 11']::text[],10),
    ('resurrections','Tabita',array['Dorkas','Dorcas']::text[],array['Skutky 9:36–42']::text[],30),
    ('resurrections','Eutychus',array[]::text[],array['Skutky 20:7–12']::text[],70),
    ('resurrections','Svätí, ktorí vstali po Ježišovej smrti',array['mnohí svätí']::text[],array['Matúš 27:52–53']::text[],100),

    ('women-prophets','Miriam',array['Mária, sestra Árona']::text[],array['Exodus 15:20']::text[],10),
    ('women-prophets','Debora',array['Deborah']::text[],array['Sudcov 4:4']::text[],10),
    ('women-prophets','Chulda',array['Hulda','Huldah']::text[],array['2 Kráľov 22:14']::text[],50),
    ('women-prophets','Izaiášova žena',array['prorokyňa, Izaiášova manželka']::text[],array['Izaiáš 8:3']::text[],70),
    ('women-prophets','Anna',array['prorokyňa Anna']::text[],array['Lukáš 2:36–38']::text[],30),
    ('women-prophets','Dcéry Filipa',array['štyri dcéry Filipa','Filipove dcéry']::text[],array['Skutky 21:8–9']::text[],100),

    ('instruments','Harfa',array[]::text[],array['1 Mojžišova 4:21','Žalm 150']::text[],10),
    ('instruments','Lýra',array['cytra']::text[],array['Daniel 3:5']::text[],50),
    ('instruments','Poľnica',array['trúba','trúbka']::text[],array['Žalm 150','Daniel 3:5']::text[],10),
    ('instruments','Cinely',array['činely']::text[],array['Žalm 150']::text[],30),
    ('instruments','Tamburína',array['bubon','ručný bubienok']::text[],array['Žalm 150']::text[],30),
    ('instruments','Flauta',array['píšťala']::text[],array['Daniel 3:5']::text[],30),
    ('instruments','Roh',array['baraní roh','šofar']::text[],array['Jozue 6:4–5']::text[],50),
    ('instruments','Desaťstrunový nástroj',array['desaťstrunová lutna']::text[],array['Žalm 92:4']::text[],70),

    ('fasting','Mojžiš',array[]::text[],array['2 Mojžišova 34:28']::text[],10),
    ('fasting','Dávid',array[]::text[],array['2 Samuelova 12:16']::text[],10),
    ('fasting','Ester',array[]::text[],array['Ester 4:16']::text[],10),
    ('fasting','Daniel',array[]::text[],array['Daniel 9:3']::text[],10),
    ('fasting','Nehemiáš',array[]::text[],array['Nehemiáš 1:4']::text[],30),
    ('fasting','Ježiš',array[]::text[],array['Matúš 4:2']::text[],10),
    ('fasting','Anna prorokyňa',array['Anna']::text[],array['Lukáš 2:37']::text[],70),
    ('fasting','Pavol',array[]::text[],array['Skutky 9:9']::text[],30),
    ('fasting','Kornélius',array['Cornelius']::text[],array['Skutky 10:30']::text[],70),

    ('jesus-miracles','Premenenie vody na víno',array['voda na víno','svadba v Káne']::text[],array['Ján 2:1–11']::text[],10),
    ('jesus-miracles','Nasýtenie päťtisíc ľudí',array['rozmnoženie chlebov a rýb']::text[],array['Marek 6:30–44']::text[],10),
    ('jesus-miracles','Chôdza po vode',array['Ježiš kráčal po vode']::text[],array['Marek 6:45–52']::text[],10),
    ('jesus-miracles','Utíšenie búrky',array['utíšenie víchrice']::text[],array['Marek 4:35–41']::text[],10),
    ('jesus-miracles','Vzkriesenie Lazara',array['Lazarus']::text[],array['Ján 11']::text[],10),
    ('jesus-miracles','Uzdravenie Bartimeja',array['slepý Bartimej']::text[],array['Marek 10:46–52']::text[],30),
    ('jesus-miracles','Uzdravenie malomocného',array['očistenie malomocného']::text[],array['Marek 1:40–45']::text[],10),
    ('jesus-miracles','Uzdravenie ochrnutého',array['uzdravenie paralytika']::text[],array['Marek 2:1–12']::text[],10),
    ('jesus-miracles','Uzdravenie človeka so zvädnutou rukou',array['zvädnutá ruka']::text[],array['Marek 3:1–6']::text[],30),
    ('jesus-miracles','Zázračný rybolov',array['veľký úlovok rýb']::text[],array['Lukáš 5:1–11']::text[],30),

    ('imprisoned','Jozef',array['Jozef v Egypte']::text[],array['1 Mojžišova 39:20']::text[],10),
    ('imprisoned','Jeremiáš',array[]::text[],array['Jeremiáš 37:15']::text[],30),
    ('imprisoned','Micheáš, syn Jimlu',array['Micheáš']::text[],array['1 Kráľov 22:26–27']::text[],70),
    ('imprisoned','Ján Krstiteľ',array['Ján']::text[],array['Matúš 14:3']::text[],10),
    ('imprisoned','Peter',array['apoštol Peter']::text[],array['Skutky 12:3–11']::text[],10),
    ('imprisoned','Pavol',array['apoštol Pavol']::text[],array['Skutky 24:27']::text[],10),
    ('imprisoned','Sílas',array['Silas']::text[],array['Skutky 16:23–40']::text[],30),

    ('judges','Otníel',array['Otniel','Otníel, syn Kenaza']::text[],array['Sudcov 3:9–11']::text[],30),
    ('judges','Ehúd',array['Ehud']::text[],array['Sudcov 3:15–30']::text[],30),
    ('judges','Šamgar',array['Shamgar']::text[],array['Sudcov 3:31']::text[],70),
    ('judges','Debora',array['Deborah']::text[],array['Sudcov 4:4–5']::text[],10),
    ('judges','Gedeon',array['Gideon']::text[],array['Sudcov 6–8']::text[],10),
    ('judges','Tóla',array['Tola']::text[],array['Sudcov 10:1–2']::text[],70),
    ('judges','Jáir',array['Jair']::text[],array['Sudcov 10:3–5']::text[],50),
    ('judges','Jefte',array['Jefta','Jephthah']::text[],array['Sudcov 11–12:7']::text[],30),
    ('judges','Ibsán',array['Ibzan']::text[],array['Sudcov 12:8–10']::text[],100),
    ('judges','Elón',array['Elon']::text[],array['Sudcov 12:11–12']::text[],100),
    ('judges','Abdón',array['Abdon']::text[],array['Sudcov 12:13–15']::text[],100),
    ('judges','Samson',array[]::text[],array['Sudcov 13–16']::text[],10),

    ('tomb-women','Mária Magdaléna',array['Mária z Magdaly']::text[],array['Ján 20:1']::text[],10),
    ('tomb-women','Mária, matka Jakuba',array['druhá Mária']::text[],array['Matúš 28:1','Marek 16:1']::text[],30),
    ('tomb-women','Salome',array[]::text[],array['Marek 16:1']::text[],50),
    ('tomb-women','Jana',array['Joanna']::text[],array['Lukáš 24:10']::text[],70),
    ('tomb-women','Ostatné ženy',array['iné ženy']::text[],array['Lukáš 24:10']::text[],30),

    ('blind-healed','Bartimej',array['Bartimeus']::text[],array['Marek 10:46–52']::text[],10),
    ('blind-healed','Slepý muž v Betsaide',array['slepý v Betsaide']::text[],array['Marek 8:22–26']::text[],50),
    ('blind-healed','Muž slepý od narodenia',array['slepý od narodenia']::text[],array['Ján 9:1–7']::text[],10),
    ('blind-healed','Dvaja slepci pri Jerichu',array['dvaja slepí pri Jerichu']::text[],array['Matúš 20:29–34']::text[],30),
    ('blind-healed','Dvaja slepci, ktorí volali Ježiša za Dávidovho syna',array['dvaja slepci v Matúšovi 9']::text[],array['Matúš 9:27–31']::text[],70),

    ('risen-jesus','Mária Magdaléna',array['Mária z Magdaly']::text[],array['Ján 20:11–18']::text[],10),
    ('risen-jesus','Ženy, ktoré sa vrátili od hrobu',array['ženy pri hrobe']::text[],array['Matúš 28:8–10']::text[],30),
    ('risen-jesus','Dvom učeníkom na ceste do Emauz',array['učeníci z Emauz','Kleopas a druhý učeník']::text[],array['Lukáš 24:13–35']::text[],30),
    ('risen-jesus','Šimonovi Petrovi',array['Peter']::text[],array['Lukáš 24:34','1 Korinťanom 15:5']::text[],10),
    ('risen-jesus','Desiatim učeníkom',array['učeníkom bez Tomáša']::text[],array['Ján 20:19–23']::text[],30),
    ('risen-jesus','Tomášovi a ostatným učeníkom',array['Tomáš']::text[],array['Ján 20:24–29']::text[],10),
    ('risen-jesus','Sedem učeníkom pri Tiberiadskom jazere',array['učeníci pri jazere']::text[],array['Ján 21:1–14']::text[],50),
    ('risen-jesus','Viac ako päťsto bratov naraz',array['päťsto bratov']::text[],array['1 Korinťanom 15:6']::text[],70),
    ('risen-jesus','Jakubovi',array[]::text[],array['1 Korinťanom 15:7']::text[],70),
    ('risen-jesus','Pavlovi',array['Saulovi z Tarzu']::text[],array['Skutky 9:3–6','1 Korinťanom 15:8']::text[],10)
  ) as v(slug,answer,aliases,refs,initial_points)
) x on x.slug=q.slug;
select public.krillion_recalculate_answer_points(id) from public.krillion_questions;
