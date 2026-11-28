# 3 builds de PvE para o Builder Maker (refeitas com a Base de cálculos)

Montadas com as regras da página Base de cálculos e as correções do Builder:
- qualidade só nos atributos de pacote;
- herança das peças fabricadas (Aço → Aprimorada → Avançada);
- talentos somados;
- alimentos do mesmo grupo não somam.

Cada link foi aberto no Builder local (porta 8766) e carregou certo. Nada foi salvo nem publicado.

**Atenção:** a maestria de armas (campo `z` do link) e as correções de cálculo só aparecem no site publicado depois da v1.0.4.

O que mudou em relação à versão anterior:
- As armaduras de chefe Avançadas, feitas em cima das peças Aprimoradas, herdam os atributos do Aço e passam a ser as mais fortes.
- Por isso, Dano e Meta trocaram de conjunto (Misteriosa e Ruína Divina deram lugar a Grifo e Macaco).
- O Tanque continua com o Mamute, agora com PV +1.875 e DEF +204 no Builder.
- Charuto e Incenso não somam, então o Tanque ficou só com o Incenso.

---

## 1. Dano: "Garra do Grifo"

Link:
https://fantasfor.github.io/fantasfor-soulmask-wiki/#builder-maker?b=eyJuIjoiR2FycmEgZG8gR3JpZm8iLCJkIjoiQnVpbGQgZGUgZGFubyBtw6F4aW1vIGNvcnBvIGEgY29ycG8gcGFyYSBjaGVmZXMsIHJ1w61uYXMgZSBmYXJtLCBjb20gbyBjb25qdW50byBHcmlmbyBUZW1wZXN0dW9zbyBBdmFuw6dhZG8uXG5GYcOnYSBhcyBwZcOnYXMgZW0gY2ltYSBkYXMgQXByaW1vcmFkYXMgKHF1ZSBoZXJkYW0gZG8gQcOnbyk6IHBlbGEgaGVyYW7Dp2EsIG8gY29uanVudG8gY2hlZ2EgYSBBVFEgKzYwJSwgRGFubyBDcsOtdC4gKzMxLDUlIGUgUFYgKzc1JSBubyBNw610aWNvLiBPIGVmZWl0byBkbyBjb25qdW50byB0ZW0gMTAlIGRlIGNoYW5jZSBkZSB0aXJhciBvIENvcnBvIFJvYnVzdG8gZG8gYWx2bywgw7N0aW1vIGNvbnRyYSBjaGVmZXMuXG5UcmlibyBHYXJyYSBjb20gUG9kZXIgZGUgQXRhcXVlIENyw610aWNvICgrOCUgQ3LDrXQuKSBjb2JyZSBvIENyw610LiBxdWUgbyBjb25qdW50byBuw6NvIGTDoS4gTWVzdHJlIGRhcyBBcm1hcyAoKzEwJSBkZSBBdW1lbnRvIGRlIERhbm8gZSArMTAlIGRlIFZlbC4gZGUgQXRhcXVlKSBlIEF0YXF1ZSBQb2Rlcm9zbyAoQVRRIMOXMSwwOSkgc29tYW0gc2VtcHJlOyBEYW5vIGRhIEVzcGFkYSBHaWdhbnRlICgrOSUpLCBQZXLDrWNpYSBlbSBDb21iYXRlIENvcnBvLWEtQ29ycG8gKCs5JSBhIGF0w6kgNSBtKSBlIEZvcsOnYSBFc21hZ2Fkb3JhICgrMTUlIGdhc3RhbmRvIFZpZ29yKSB2YWxlbSBuYXMgY29uZGnDp8O1ZXMgZGVsZXMuIFJpdG1vIEZhdGFsIGUgTWFpcyBlIE1haXMgQ29yYWdlbSBhY3VtdWxhbSBiw7RudXMgZHVyYW50ZSBhIGx1dGEuXG5Db21vIGpvZ2FyOiBtYW50ZW5oYSBvIFZpZ29yIGFjaW1hIGRlIDcwJSAoQW7DqWlzIGRlIEFiw7Nib3JhKSwgYWJyYSBjb20gQcOnb3VndWVpcm8gcGFyYSBiYWl4YXIgYSBERUYsIGZpbmFsaXplIGNvbSBRdWVkYSBkbyBUaWdyZSBlIHVzZSBvIE1hcnRlbG8gY29udHJhIGFsdm9zIGNvbSBtdWl0YSBSZXNpbGnDqm5jaWEuXG5Qb250b3MgZnJhY29zOiBwb3VjYSBjdXJhOyBkZXBlbmRhIGRhIGVzcXVpdmEgZSBuw6NvIGZpcXVlIHNlbSBWaWdvci4iLCJjIjoid2FycmlvciIsInQiOlsiNDAwMDMxIiwiNjAwMDExIiwiMTMwMDYxIiwiMTAwMDMxIiwiMTYwNDgxIiwiMTYwNTgxIiwiMTUwMDUxIiwiMTYwMDgxIl0sImEiOnsiYXJtb3IiOiJCUF9aQl9ZaUZ1X0Jvc3NfM18yIiwicGFudHMiOiJCUF9aQl9LdVppX0Jvc3NfM18yIiwiYm9vdHMiOiJCUF9aQl9YaWVaaV9Cb3NzXzNfMiIsImdsb3ZlcyI6IkJQX1pCX1Nob3VUYW9fQm9zc18zXzIiLCJuZWNrbGFjZSI6IkJQX1pCX1hpYW5nTGlhbl9Cb3NzXzNfMiIsInJpbmciOiJCUF9aQl9KaWVaaGlfQm9zc18zXzIifSwicSI6NSwiZiI6WyJEYW9KdV9JdGVtX0Zpc2hfS2FzaGEiLCJEYW9KdV9JdGVtX01hRGFpQ2hhIiwiRGFvSnVfSXRlbV9ZYW5Sb3VHYW5fMyIsIkRhb0p1X0l0ZW1fWW91WmhhTmFuR3VhUXVhbiIsIkRhb0p1X0l0ZW1fRmVuZ01pSml1IiwiRGFvSnVfSXRlbV9KdWFuWWFuIixudWxsXSwidyI6WyJCUF9XdVFpX0RhSmlhbl9KaW5nSHVhIiwiQlBfV3VRaV9DaHVpX0ppbmdIdWEiXSwibSI6IkRhb0p1X01hc2tfMDMiLCJ6Ijp7ImppYW4iOls4MDMsODA1LDg5OV0sImNodWkiOls0OTcsNDA2XX19

Escolhas:
- Classe Guerreiro, qualidade Mítico.
- Conjunto Armadura de Penas de Grifo Tempestuoso Avançadas completo (6/6).
- Armas: Espada Grande Aprimorada + Martelo Aprimorado.
- Máscara: Marca da Selva.
- Talentos: Tribo: Poder de Ataque Crítico | Mestre das Armas | Aumento de Dano da Espada Gigante | Ataque Poderoso | Força Esmagadora | Ritmo Fatal | Perícia em Combate Corpo-a-Corpo | Mais e Mais Coragem.
- Maestria: Açougueiro, Queda do Tigre, Corte Tetra-Tornado; Enfraquecimento, Lamento da Terra Partida.
- Alimentos: Mingau de Peixe e Aveia, Erva-mate, Presunto Defumado, Anéis de Abóbora Frita, Hidromel, Charuto.

Descrição (já está no link):

> Build de dano máximo corpo a corpo para chefes, ruínas e farm, com o conjunto Grifo Tempestuoso Avançado.
> Faça as peças em cima das Aprimoradas (que herdam do Aço): pela herança, o conjunto chega a ATQ +60%, Dano Crít. +31,5% e PV +75% no Mítico. O efeito do conjunto tem 10% de chance de tirar o Corpo Robusto do alvo, ótimo contra chefes.
> Tribo Garra com Poder de Ataque Crítico (+8% Crít.) cobre o Crít. que o conjunto não dá. Mestre das Armas (+10% de Aumento de Dano e +10% de Vel. de Ataque) e Ataque Poderoso (ATQ ×1,09) somam sempre; Dano da Espada Gigante (+9%), Perícia em Combate Corpo-a-Corpo (+9% a até 5 m) e Força Esmagadora (+15% gastando Vigor) valem nas condições deles. Ritmo Fatal e Mais e Mais Coragem acumulam bônus durante a luta.
> Como jogar: mantenha o Vigor acima de 70% (Anéis de Abóbora), abra com Açougueiro para baixar a DEF, finalize com Queda do Tigre e use o Martelo contra alvos com muita Resiliência.
> Pontos fracos: pouca cura; dependa da esquiva e não fique sem Vigor.

---

## 2. Tanque: "Muralha de Mamute"

Link:
https://fantasfor.github.io/fantasfor-soulmask-wiki/#builder-maker?b=eyJuIjoiTXVyYWxoYSBkZSBNYW11dGUiLCJkIjoiQnVpbGQgZGUgdGFucXVlIGNvbSBlc2N1ZG8gcGFyYSBzZWd1cmFyIG8gZGFubyBkb3MgY2hlZmVzIGVucXVhbnRvIG8gZ3J1cG8gYXRhY2EsIGNvbSBvIGNvbmp1bnRvIE1hbXV0ZSBBdmFuw6dhZG8uXG5GZWl0byBlbSBjaW1hIGRhcyBwZcOnYXMgQXByaW1vcmFkYXMgKHF1ZSBoZXJkYW0gZG8gQcOnbyksIG8gY29uanVudG8gY2hlZ2Egbm8gTcOtdGljbyBhIERFRiArMjA0IGUgKzUyLDUlLCBQViArMS44NzUgZSArNzUlLCBSZWR1w6fDo28gZGUgRGFubyAyMiw1JSBlIFJlZHXDp8OjbyBkZSBEYW5vIENyw610LiAzMSw1JS4gQ29tIGEgUmVzaWxpw6puY2lhIHplcmFkYSwgbyBjb25qdW50byBkw6EgQ29ycG8gUm9idXN0byBxdWUgcmVmbGV0ZSA1MCUgZG8gZGFuby5cblRyaWJvIFBlZGVybmVpcmE6IFBvZGVyIGRlIERlZmVzYSAoREVGIMOXMSwwOSkgZSBvIGV4Y2x1c2l2byBFeHBsb3PDo28gZGUgUmVzaXN0w6puY2lhIChyZWN1cGVyYSBSZXNpbGnDqm5jaWEgZSBhY3VtdWxhIERFRiBhIGNhZGEgZGVmZXNhKS4gT3NzbyBEdXJvIGltcGVkZSBjcsOtdGljb3MgY29tIFJlc2lsacOqbmNpYSBhY2ltYSBkZSA1MCUuIEFsw612aW8gZGUgTGVzw6NvIChSZWR1w6fDo28gZGUgRGFubyArOSUpIGUgVml0YWxpZGFkZSBDb21wbGV0YSAoUFYgw5cxLDA5KSBzb21hbSBzZW1wcmU7IE1pdGlnYW5kbyBDcmlzZXMgbGltaXRhIGdvbHBlcyBncmFuZGVzIGEgMyUgZG8gUFY7IFJlc2lzdMOqbmNpYSAoKzgwJSBkZSBERUYgYXDDs3MgZGVmZW5kZXIpIGUgQmxvcXVlaW8gZSBDb250cmEtQXRhcXVlIGNvbSBFc2N1ZG8gdHJhbnNmb3JtYW0gY2FkYSBkZWZlc2EgZW0gdmFudGFnZW0uXG5Db21vIGpvZ2FyOiBzZWd1cmUgbyBlc2N1ZG8sIHVzZSBQcmVwYXJhw6fDo28gcGFyYSBHb2xwZWFyIGUgQ29tYm8gZGUgRXNjdWRvIGUgTMOibWluYSwgZSBQYXJlZGUgVmVydGljYWwgcGFyYSByZWN1cGVyYXIgUFYuIEEgVG9jaGEgZGEgRXRlcm5pZGFkZSBjb252ZXJ0ZSAyMCUgZG8gZGFubyBzb2ZyaWRvIGVtIGN1cmEgbm8gTWltZXRpc21vLlxuUG9udG9zIGZyYWNvczogZGFubyBiYWl4byBlIG11aXRvIGdhc3RvIGRlIFZpZ29yOyBDaGFydXRvIGUgSW5jZW5zbyBuw6NvIHNvbWFtLCBlbnTDo28gdXNlIHPDsyB1bS4iLCJjIjoiZ3VhcmQiLCJ0IjpbIjQxMDAxMSIsIjYwMDAxMiIsIjEwMDA1MSIsIjEwMDA2MSIsIjE2MDI5MSIsIjE2MDQ5MSIsIjE2MDUwMSIsIjE2MDk2MSJdLCJhIjp7ImFybW9yIjoiQlBfWkJfWWlGdV9Cb3NzXzVfMiIsInBhbnRzIjoiQlBfWkJfS3VaaV9Cb3NzXzVfMiIsImJvb3RzIjoiQlBfWkJfWGllWmlfQm9zc181XzIiLCJnbG92ZXMiOiJCUF9aQl9TaG91VGFvX0Jvc3NfNV8yIiwibmVja2xhY2UiOiJCUF9aQl9YaWFuZ0xpYW5fQm9zc181XzIiLCJyaW5nIjoiQlBfWkJfSmllWmhpX0Jvc3NfNV8yIn0sInEiOjUsImYiOlsiRGFvSnVfSXRlbV9Zb3VaaGFZdU1pSnVhbkJpbmciLCJEYW9KdV9JdGVtX01hRGFpQ2hhIiwiRGFvSnVfSXRlbV9Zb3VaaGFYaVlvdUxlaVBhaSIsIkRhb0p1X0l0ZW1fWW91WmhhTmFuR3VhUXVhbiIsIkRhb0p1X0l0ZW1fRmVuZ01pSml1IiwiRGFvSnVfSXRlbV9JbmNlbnNlIixudWxsXSwidyI6WyJCUF9XdVFpX0R1bl9KaW5nSHVhIiwiQlBfV3VRaV9EYW9fSmluZ0h1YSJdLCJtIjoiRGFvSnVfTWFza18wMSIsInoiOnsiZHVuIjpbNTAxLDUwOCw1OTcsNTk4XSwiZGFvIjpbMTAzXX19

Escolhas:
- Classe Guarda, qualidade Mítico.
- Conjunto Armadura de Couro de Mamute Avançadas completo (6/6).
- Armas: Escudo Aprimorado + Espadão Aprimorado.
- Máscara: Tocha da Eternidade.
- Talentos: Tribo: Poder de Defesa | Osso Duro | Alívio de Lesão | Vitalidade Completa | Resistência | Bloqueio e Contra-Ataque com Escudo | Explosão de Resistência | Mitigando Crises.
- Maestria: Contra-Ataque de Escudo, Preparação para Golpear, Combo de Escudo e Lâmina, Parede Vertical; Corte de Investida.
- Alimentos: Taco Frito, Erva-mate, Bife Raro Frito, Anéis de Abóbora Frita, Hidromel, Incenso.

Descrição (já está no link):

> Build de tanque com escudo para segurar o dano dos chefes enquanto o grupo ataca, com o conjunto Mamute Avançado.
> Feito em cima das peças Aprimoradas (que herdam do Aço), o conjunto chega no Mítico a DEF +204 e +52,5%, PV +1.875 e +75%, Redução de Dano 22,5% e Redução de Dano Crít. 31,5%. Com a Resiliência zerada, o conjunto dá Corpo Robusto que reflete 50% do dano.
> Tribo Pederneira: Poder de Defesa (DEF ×1,09) e o exclusivo Explosão de Resistência (recupera Resiliência e acumula DEF a cada defesa). Osso Duro impede críticos com Resiliência acima de 50%. Alívio de Lesão (Redução de Dano +9%) e Vitalidade Completa (PV ×1,09) somam sempre; Mitigando Crises limita golpes grandes a 3% do PV; Resistência (+80% de DEF após defender) e Bloqueio e Contra-Ataque com Escudo transformam cada defesa em vantagem.
> Como jogar: segure o escudo, use Preparação para Golpear e Combo de Escudo e Lâmina, e Parede Vertical para recuperar PV. A Tocha da Eternidade converte 20% do dano sofrido em cura no Mimetismo.
> Pontos fracos: dano baixo e muito gasto de Vigor; Charuto e Incenso não somam, então use só um.

---

## 3. Meta: "Lança do Lobo Incansável"

Link:
https://fantasfor.github.io/fantasfor-soulmask-wiki/#builder-maker?b=eyJuIjoiTGFuw6dhIGRvIExvYm8gSW5jYW5zw6F2ZWwiLCJkIjoiQnVpbGQgZXF1aWxpYnJhZGEgcGFyYSBQdkU6IGRhbm8sIGN1cmEgZSBkZWZlc2EgcGFyYSBmYXplciBjaGVmZXMsIHJ1w61uYXMgZSBleHBsb3Jhw6fDo28gc2VtIHRyb2NhciBkZSBlcXVpcGFtZW50bywgY29tIG8gY29uanVudG8gTWFjYWNvIEdpZ2FudGUgQXZhbsOnYWRvLlxuRmVpdG8gZW0gY2ltYSBkYXMgQXByaW1vcmFkYXMgKHF1ZSBoZXJkYW0gZG8gQcOnbyksIG8gY29uanVudG8gY2hlZ2Egbm8gTcOtdGljbyBhIFBWICsxLjg3NSBlICs4Miw1JSwgREVGICsxNzQgZSArNTIsNSUsIEFUUSArNTIsNSUgZSBEYW5vIENyw610LiArMzEsNSU7IG8gZWZlaXRvIGTDoSArNTAgZGUgbGltaXRlIGRlIFZpZ29yLCByZWN1cGVyYSAwLDUlIGRvIFBWIHBvciBzZWd1bmRvIGUgdGVtIGNoYW5jZSBkZSBJbXBhY3RvIFBvZGVyb3NvIGVtIGFsdm9zIGNvbSBwb3VjYSBSZXNpbGnDqm5jaWEuXG5UcmlibyBMb2JvIFNlbHZhZ2VtOiBGb3LDp2EgZG8gTG9ibyBTZWx2YWdlbSAoKzglIGRlIGRhbm8gZSBTYW5ncmFtZW50bykgZSBvIGV4Y2x1c2l2byBSb3VibyBkZSBBdW1lbnRvIGRlIERhbm8uIE1lc3RyZSBkYXMgQXJtYXMgKCsxMCUgZGUgQXVtZW50byBkZSBEYW5vIGUgVmVsLiBkZSBBdGFxdWUpLCBBdGFxdWUgUG9kZXJvc28gKEFUUSDDlzEsMDkpLCBBbMOtdmlvIGRlIExlc8OjbyAoUmVkdcOnw6NvIGRlIERhbm8gKzklKSBlIFZpdGFsaWRhZGUgQ29tcGxldGEgKFBWIMOXMSwwOSkgc29tYW0gc2VtcHJlOyBBdW1lbnRvIGRlIERhbm8gZGEgTGFuw6dhICgrOSUpIHZhbGUgY29tIGEgbGFuw6dhOyBEZXNlam8gZGUgU2FuZ3VlIGN1cmEgY29tIG8gZGFuby5cbkNvbW8gam9nYXI6IExhbsOnYSBkZSBwZXJ0byAoUmFqYWRhIGRlIExhbsOnYSBpZ25vcmEgYm9hIHBhcnRlIGRhIERFRjsgSW1wYWN0byBJbnRpbWlkYWRvciBhdG9yZG9hIGUgZMOhIGNyw610aWNvKSBlIEFyY28gTG9uZ28gw6AgZGlzdMOibmNpYSAoVGlyb3RlaW8gRmF0YWw7IE9ic2N1cmVjaW1lbnRvIGNvbnRyYSBjaGVmZXMpLiBBIEd1YXJkYSBkZSBTYW5ndWUgRmVyb3ogcmVmbGV0ZSAzMCUgZG8gZGFubyBjb3JwbyBhIGNvcnBvLlxuUG9udG9zIGZyYWNvczogbsOjbyDDqSBhIG1lbGhvciBlbSBuZW5odW0gZXh0cmVtbzsgY29udHJhIGNoZWZlcyBtdWl0byBmb3J0ZXMsIGpvZ3VlIGNvbSBlc3F1aXZhLiIsImMiOiJodW50ZXIiLCJ0IjpbIjQyMDUxMSIsIjYwMDAxMSIsIjEzMDAyMSIsIjEwMDAzMSIsIjEwMDA1MSIsIjE2MDExMSIsIjE3MDIxMSIsIjEwMDA2MSJdLCJhIjp7ImFybW9yIjoiQlBfWkJfWWlGdV9Cb3NzXzRfMiIsInBhbnRzIjoiQlBfWkJfS3VaaV9Cb3NzXzRfMiIsImJvb3RzIjoiQlBfWkJfWGllWmlfQm9zc180XzIiLCJnbG92ZXMiOiJCUF9aQl9TaG91VGFvX0Jvc3NfNF8yIiwibmVja2xhY2UiOiJCUF9aQl9YaWFuZ0xpYW5fQm9zc180XzIiLCJyaW5nIjoiQlBfWkJfSmllWmhpX0Jvc3NfNF8yIn0sInEiOjUsImYiOlsiRGFvSnVfSXRlbV9GaXNoX0thc2hhIiwiRGFvSnVfSXRlbV9NYURhaUNoYSIsIkRhb0p1X0l0ZW1fWWFuUm91R2FuXzMiLCJEYW9KdV9JdGVtX0h1bkhlR3VvSmlhbmciLCJEYW9KdV9JdGVtX0ZlbmdNaUppdSIsIkRhb0p1X0l0ZW1fSW5jZW5zZSIsbnVsbF0sInciOlsiQlBfV3VRaV9NYW9fSmluZ0h1YSIsIkJQX1d1UWlfQ2hhbmdHb25nX0ppbmdIdWEiXSwibSI6IkRhb0p1X01hc2tfMDQiLCJ6Ijp7Im1hbyI6WzIwNSwyOTUsMjk3XSwiZ29uZyI6WzMwMiwzOTZdfX0

Escolhas:
- Classe Caçador, qualidade Mítico.
- Conjunto Armadura de Couro de Macaco Gigante Avançado completo (6/6).
- Armas: Lança Aprimorada + Arco Longo Aprimorado.
- Máscara: Guarda de Sangue Feroz.
- Talentos: Tribo – Força do Lobo Selvagem | Mestre das Armas | Aumento de Dano da Lança | Ataque Poderoso | Alívio de Lesão | Desejo de Sangue | Roubo de Aumento de Dano | Vitalidade Completa.
- Maestria: Rajada de Lança, Impacto Intimidador, Giro Turbilhão; Tiroteio Fatal, Obscurecimento.
- Alimentos: Mingau de Peixe e Aveia, Erva-mate, Presunto Defumado, Geleia Mista, Hidromel, Incenso.

Descrição (já está no link):

> Build equilibrada para PvE: dano, cura e defesa para fazer chefes, ruínas e exploração sem trocar de equipamento, com o conjunto Macaco Gigante Avançado.
> Feito em cima das Aprimoradas (que herdam do Aço), o conjunto chega no Mítico a PV +1.875 e +82,5%, DEF +174 e +52,5%, ATQ +52,5% e Dano Crít. +31,5%; o efeito dá +50 de limite de Vigor, recupera 0,5% do PV por segundo e tem chance de Impacto Poderoso em alvos com pouca Resiliência.
> Tribo Lobo Selvagem: Força do Lobo Selvagem (+8% de dano e Sangramento) e o exclusivo Roubo de Aumento de Dano. Mestre das Armas (+10% de Aumento de Dano e Vel. de Ataque), Ataque Poderoso (ATQ ×1,09), Alívio de Lesão (Redução de Dano +9%) e Vitalidade Completa (PV ×1,09) somam sempre; Aumento de Dano da Lança (+9%) vale com a lança; Desejo de Sangue cura com o dano.
> Como jogar: Lança de perto (Rajada de Lança ignora boa parte da DEF; Impacto Intimidador atordoa e dá crítico) e Arco Longo à distância (Tiroteio Fatal; Obscurecimento contra chefes). A Guarda de Sangue Feroz reflete 30% do dano corpo a corpo.
> Pontos fracos: não é a melhor em nenhum extremo; contra chefes muito fortes, jogue com esquiva.

---

## Perguntas que continuam em aberto

1. A herança passa adiante os atributos sorteados da peça consumida? O Builder conta só os fixos e os de pacote.
2. Quanto cada ponto de Força, Agilidade, Sabedoria, Constituição e Resistência dá? Isso fica no código compilado do jogo.
3. No golpe final, os % de dano geral (Mestre das Armas) e de arma específica (Espada Gigante) se somam ou se multiplicam? Os dois valem, mas a fórmula fica no código.
