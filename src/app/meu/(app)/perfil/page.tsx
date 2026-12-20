import { contextoPortal, mascarar } from "@/lib/portal/colaborador";
import { formatDay } from "@/lib/rh/colaboradores";
import PerfilForm from "@/components/portal/PerfilForm";
import NovaSolicitacao from "@/components/portal/NovaSolicitacao";
import { Linha, Secao, Titulo } from "@/components/portal/ui";

export default async function PerfilPage() {
  const { colab: c } = (await contextoPortal())!;
  const s = (v: string | null) => v ?? "";
  return (
    <>
      <Titulo sub="Mantenha seus dados de contato atualizados. Alterações de identificação e dados bancários passam pelo RH.">Meu perfil</Titulo>

      <Secao titulo="Contato, endereço e emergência">
        <PerfilForm
          inicial={{
            telefone: s(c.telefone), email: s(c.email), cep: s(c.cep), logradouro: s(c.logradouro), numero: s(c.numero), complemento: s(c.complemento),
            bairro: s(c.bairro), cidade: s(c.cidade), uf: s(c.uf),
            emergencia_nome: s(c.emergencia_nome), emergencia_telefone: s(c.emergencia_telefone), emergencia_parentesco: s(c.emergencia_parentesco),
          }}
        />
      </Secao>

      <Secao titulo="Dados de identificação e bancários">
        <p className="mb-3 text-sm text-stone-600">Por segurança, mostramos só o final. Para corrigir algum deles, envie o pedido abaixo: o RH confere e atualiza.</p>
        <dl className="mb-4">
          <Linha rotulo="Nome" valor={c.nome} />
          <Linha rotulo="CPF" valor={mascarar(c.cpf)} />
          <Linha rotulo="RG" valor={mascarar(c.rg)} />
          <Linha rotulo="Data de nascimento" valor={c.data_nascimento ? formatDay(c.data_nascimento) : ""} />
          <Linha rotulo="Banco / agência" valor={[c.banco, c.agencia && `ag. ${mascarar(c.agencia, 2)}`].filter(Boolean).join(" · ")} />
          <Linha rotulo="Conta" valor={mascarar(c.conta)} />
          <Linha rotulo="Chave Pix" valor={mascarar(c.chave_pix)} />
        </dl>
        <details className="rounded-lg border border-stone-200 p-3">
          <summary className="cursor-pointer text-sm font-semibold text-brand-800">Pedir correção desses dados</summary>
          <div className="mt-3">
            <NovaSolicitacao tipoInicial="dados" travarTipo />
          </div>
        </details>
      </Secao>
    </>
  );
}
