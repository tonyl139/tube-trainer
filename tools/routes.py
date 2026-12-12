# Ordered station sequences per line (each list = one stretch of track, in order).
# Only needs to cover zones 1-2 (incl. 2/3) plus one station beyond each end.
# Display names; suffixes mark same-name stations that are separate buildings.
ROUTES = {
 "Bakerloo": [["Harlesden","Willesden Junction","Kensal Green","Queen's Park","Kilburn Park","Maida Vale","Warwick Avenue","Paddington","Edgware Road (Bakerloo)","Marylebone","Baker Street","Regent's Park","Oxford Circus","Piccadilly Circus","Charing Cross","Embankment","Waterloo","Lambeth North","Elephant & Castle"]],
 "Central": [
   ["Ealing Broadway","West Acton","North Acton","East Acton","White City","Shepherd's Bush","Holland Park","Notting Hill Gate","Queensway","Lancaster Gate","Marble Arch","Bond Street","Oxford Circus","Tottenham Court Road","Holborn","Chancery Lane","St Paul's","Bank","Liverpool Street","Bethnal Green (Central)","Mile End","Stratford","Leyton"],
   ["Hanger Lane","North Acton"]],
 "Circle": [["Hammersmith (H&C and Circle)","Goldhawk Road","Shepherd's Bush Market","Wood Lane","Latimer Road","Ladbroke Grove","Westbourne Park","Royal Oak","Paddington","Edgware Road (Circle, District, H&C)","Baker Street","Great Portland Street","Euston Square","King's Cross St Pancras","Farringdon","Barbican","Moorgate","Liverpool Street","Aldgate","Tower Hill","Monument","Cannon Street","Mansion House","Blackfriars","Temple","Embankment","Westminster","St James's Park","Victoria","Sloane Square","South Kensington","Gloucester Road","High Street Kensington","Notting Hill Gate","Bayswater","Paddington","Edgware Road (Circle, District, H&C)"]],
 "District": [
   ["Plaistow","West Ham","Bromley-by-Bow","Bow Road","Mile End","Stepney Green","Whitechapel","Aldgate East","Tower Hill","Monument","Cannon Street","Mansion House","Blackfriars","Temple","Embankment","Westminster","St James's Park","Victoria","Sloane Square","South Kensington","Gloucester Road","Earl's Court","West Kensington","Barons Court","Hammersmith (District and Piccadilly)","Ravenscourt Park","Stamford Brook","Turnham Green","Chiswick Park"],
   ["Turnham Green","Gunnersbury"],
   ["Earl's Court","West Brompton","Fulham Broadway","Parsons Green","Putney Bridge","East Putney","Southfields"],
   ["Earl's Court","High Street Kensington","Notting Hill Gate","Bayswater","Paddington","Edgware Road (Circle, District, H&C)"],
   ["Earl's Court","Kensington (Olympia)"]],
 "Hammersmith & City": [["Hammersmith (H&C and Circle)","Goldhawk Road","Shepherd's Bush Market","Wood Lane","Latimer Road","Ladbroke Grove","Westbourne Park","Royal Oak","Paddington","Edgware Road (Circle, District, H&C)","Baker Street","Great Portland Street","Euston Square","King's Cross St Pancras","Farringdon","Barbican","Moorgate","Liverpool Street","Aldgate East","Whitechapel","Stepney Green","Mile End","Bow Road","Bromley-by-Bow","West Ham","Plaistow"]],
 "Jubilee": [["Dollis Hill","Willesden Green","Kilburn","West Hampstead","Finchley Road","Swiss Cottage","St John's Wood","Baker Street","Bond Street","Green Park","Westminster","Waterloo","Southwark","London Bridge","Bermondsey","Canada Water","Canary Wharf","North Greenwich","Canning Town","West Ham","Stratford"]],
 "Metropolitan": [["Wembley Park","Finchley Road","Baker Street","Great Portland Street","Euston Square","King's Cross St Pancras","Farringdon","Barbican","Moorgate","Liverpool Street","Aldgate"]],
 "Northern": [
   ["Golders Green","Hampstead","Belsize Park","Chalk Farm","Camden Town"],
   ["Highgate","Archway","Tufnell Park","Kentish Town","Camden Town"],
   ["Camden Town","Mornington Crescent","Euston","Warren Street","Goodge Street","Tottenham Court Road","Leicester Square","Charing Cross","Embankment","Waterloo","Kennington"],
   ["Camden Town","Euston","King's Cross St Pancras","Angel","Old Street","Moorgate","Bank","London Bridge","Borough","Elephant & Castle","Kennington"],
   ["Kennington","Oval","Stockwell","Clapham North","Clapham Common","Clapham South","Balham"],
   ["Kennington","Nine Elms","Battersea Power Station"]],
 "Piccadilly": [["Acton Town","Turnham Green","Hammersmith (District and Piccadilly)","Barons Court","Earl's Court","Gloucester Road","South Kensington","Knightsbridge","Hyde Park Corner","Green Park","Piccadilly Circus","Leicester Square","Covent Garden","Holborn","Russell Square","King's Cross St Pancras","Caledonian Road","Holloway Road","Arsenal","Finsbury Park","Manor House","Turnpike Lane"]],
 "Victoria": [["Brixton","Stockwell","Vauxhall","Pimlico","Victoria","Green Park","Oxford Circus","Warren Street","Euston","King's Cross St Pancras","Highbury & Islington","Finsbury Park","Seven Sisters"]],
 "Waterloo & City": [["Waterloo","Bank"]],
 "Elizabeth": [
   ["Acton Main Line","Paddington","Bond Street","Tottenham Court Road","Farringdon","Liverpool Street","Whitechapel","Stratford","Maryland"],
   ["Whitechapel","Canary Wharf","Custom House"]],
 "DLR": [
   ["Bank","Shadwell","Limehouse","Westferry","West India Quay","Canary Wharf","Heron Quays","South Quay","Crossharbour","Mudchute","Island Gardens","Cutty Sark","Greenwich","Deptford Bridge","Elverson Road","Lewisham"],
   ["Tower Gateway","Shadwell"],
   ["Westferry","Poplar"],
   ["West India Quay","Poplar"],
   ["Poplar","All Saints","Langdon Park","Devons Road","Bow Church","Pudding Mill Lane","Stratford"],
   ["Poplar","Blackwall","East India","Canning Town"],
   ["Canning Town","Star Lane","West Ham","Abbey Road","Stratford High Street","Stratford","Stratford International"],
   ["Canning Town","Royal Victoria"],
   ["Canning Town","West Silvertown"]],
 # London Overground (named lines since Nov 2024) - toggle
 "Lioness": [["Euston","South Hampstead","Kilburn High Road","Queen's Park","Kensal Green","Willesden Junction","Harlesden"]],
 "Mildmay": [
   ["South Acton","Acton Central","Willesden Junction","Kensal Rise","Brondesbury Park","Brondesbury","West Hampstead","Finchley Road & Frognal","Hampstead Heath","Gospel Oak","Kentish Town West","Camden Road","Caledonian Road & Barnsbury","Highbury & Islington","Canonbury","Dalston Kingsland","Hackney Central","Homerton","Hackney Wick","Stratford"],
   ["Clapham Junction","Imperial Wharf","West Brompton","Kensington (Olympia)","Shepherd's Bush","Willesden Junction"]],
 "Windrush": [
   ["Highbury & Islington","Canonbury","Dalston Junction","Haggerston","Hoxton","Shoreditch High Street","Whitechapel","Shadwell","Wapping","Rotherhithe","Canada Water","Surrey Quays","New Cross"],
   ["Surrey Quays","Queens Road Peckham","Peckham Rye","Denmark Hill","Clapham High Street","Wandsworth Road","Clapham Junction"],
   ["Surrey Quays","New Cross Gate","Brockley","Honor Oak Park"]],
 "Suffragette": [["Gospel Oak","Upper Holloway","Crouch Hill"]],
 "Weaver": [
   ["Liverpool Street","Bethnal Green (Weaver)","Cambridge Heath","London Fields","Hackney Downs","Rectory Road","Stoke Newington","Stamford Hill"],
   ["Hackney Downs","Clapton","St James Street"]],
}
OVERGROUND = ["Lioness","Mildmay","Windrush","Suffragette","Weaver","Liberty"]
COLOURS = {
 "Bakerloo":"#B36305","Central":"#E32017","Circle":"#FFD300","District":"#00782A",
 "Hammersmith & City":"#F3A9BB","Jubilee":"#A0A5A9","Metropolitan":"#9B0056","Northern":"#000000",
 "Piccadilly":"#003688","Victoria":"#0098D4","Waterloo & City":"#95CDBA","Elizabeth":"#6950A1",
 "DLR":"#00A4A7","Lioness":"#FAA61A","Mildmay":"#006FE6","Windrush":"#EE2E24",
 "Suffragette":"#5BBD72","Weaver":"#823A62",
}
