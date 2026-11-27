# Fontes geográficas

- Limites das 27 UFs: [API de Malhas do IBGE](https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/vnd.geo+json&qualidade=minima&intrarregiao=UF), qualidade mínima. Geometria projetada localmente para SVG; nenhum serviço de mapas recebe visitas ou contatos.
- Municípios e coordenadas aproximadas: [kelvins/municipios-brasileiros](https://github.com/kelvins/municipios-brasileiros), licença MIT, 5571 municípios. Licença preservada em `megabox-backend/data/MUNICIPIOS-LICENSE.txt`. As coordenadas representam o município, não o endereço do contato.
- Cidades das páginas: dados estruturados das páginas publicadas da Megabox; 183 páginas com cidade/UF.
- Localização por IP: [DB-IP City Lite](https://db-ip.com/db/download/ip-to-city-lite), novembro de 2026, CC BY 4.0. Atribuição visível no painel. Consulta local no servidor; não enviamos IP a API externa. Base não versionada; o build baixa e verifica seu hash. Resultado aproximado e sujeito a ausência/correção, VPNs e redes móveis. Não há reconstrução retroativa de localização não coletada.
