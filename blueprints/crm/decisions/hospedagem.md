# Decisão: onde o sistema roda

## O que a arquitetura exige

- **Um servidor que não durma** para a `api` e, sobretudo, para o serviço de canais: a conexão não oficial do WhatsApp é um socket aberto. Hospedagem que desliga o processo por inatividade e função sob demanda não servem a ele.
- **Um Postgres comum.** A planta não usa recurso exclusivo de nenhum provedor, então o banco muda de lugar com um dump.
- **Hospedagem estática** para o `admin`.

## As alternativas

| Alternativa | Serve quando | Risco |
|---|---|---|
| **Só na sua máquina,** com Docker | você está desenvolvendo, ou atende só com o computador ligado | para de atender quando a máquina desliga |
| **Banco gerenciado + servidor pequeno + estático** | você quer começar sem custo ou perto disso | confira no dia o que o plano gratuito de cada provedor permite: eles mudam, e o do servidor costuma dormir |
| **Um servidor só,** com tudo em Docker | você quer um lugar para cuidar | o backup do banco passa a ser seu |

## O que o autor escolheu

Desenvolver na máquina; depois, banco gerenciado, `admin` em hospedagem estática e um servidor pequeno para a `api` e os canais. **Por quê:** o custo começa perto de zero, e o banco comum deixa trocar de provedor com um dump.

## Quando rever

Quando o volume de mensagens ou o custo mudar, ou quando o provedor mudar o plano.
