// Home antes da votação (sem edição ativa ou em rascunho): aviso e os três passos.
import { NoticeBox } from "@/components/awards/awards-hero";
import { stepCardStyle } from "@/components/awards/theme";

const steps = [
  {
    title: "Entre com o Google",
    text: "Um clique, sem criar senha. Do Google usamos só nome, e-mail e foto.",
  },
  {
    title: "Vote nas categorias",
    text: "Um voto por categoria. Dá para trocar até o encerramento.",
  },
  {
    title: "Veja o resultado",
    text: "Os totais ficam públicos quando os resultados forem publicados.",
  },
];

export function ComingSoon({
  notice,
  children,
}: {
  notice: string;
  /** Dentro da caixa dourada, abaixo do aviso (contagem regressiva). */
  children?: React.ReactNode;
}) {
  return (
    <>
      <div className="mx-auto w-full max-w-[1200px] px-4 py-8">
        <NoticeBox>
          <p>{notice}</p>
          {children}
        </NoticeBox>
      </div>

      <section
        aria-labelledby="como-vai-funcionar"
        className="mx-auto w-full max-w-[1200px] px-4 pt-2 pb-18"
      >
        <h2
          id="como-vai-funcionar"
          className="mb-6 text-center text-2xl font-black text-primary uppercase"
        >
          Como vai funcionar
        </h2>
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="awards-3d border border-t-8 p-6"
              style={stepCardStyle(index)}
            >
              {/* A ordem já é anunciada pela lista. */}
              <span
                aria-hidden
                className="flex size-11 items-center justify-center border-2 border-[#1b1b1b] bg-primary text-[1.375rem] font-black text-primary-foreground"
              >
                {index + 1}
              </span>
              <h3 className="mt-4 text-[1.3125rem] font-black text-balance uppercase">
                {step.title}
              </h3>
              <p className="mt-2 leading-normal">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
