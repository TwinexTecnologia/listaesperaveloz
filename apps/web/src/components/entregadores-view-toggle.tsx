"use client";

import { type ReactNode, useMemo, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type EntregadoresView = "entregadores" | "performance";

type EntregadoresViewToggleProps = {
  initialView: EntregadoresView;
  entregadoresContent: ReactNode;
  performanceContent: ReactNode;
};

function buildViewUrl(pathname: string, currentSearchParams: URLSearchParams, view: EntregadoresView) {
  const nextSearchParams = new URLSearchParams(currentSearchParams.toString());

  if (view === "performance") {
    nextSearchParams.set("painel", "performance");
  } else {
    nextSearchParams.delete("painel");
  }

  const query = nextSearchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function EntregadoresViewToggle({
  initialView,
  entregadoresContent,
  performanceContent,
}: EntregadoresViewToggleProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const activeView = initialView;
  const performanceUrl = useMemo(
    () => buildViewUrl(pathname, new URLSearchParams(searchParams.toString()), "performance"),
    [pathname, searchParams],
  );
  const entregadoresUrl = useMemo(
    () => buildViewUrl(pathname, new URLSearchParams(searchParams.toString()), "entregadores"),
    [pathname, searchParams],
  );

  function navigateTo(url: string) {
    startTransition(() => {
      router.replace(url, { scroll: false });
    });
  }

  return (
    <>
      {activeView === "performance" ? (
        <>
          {performanceContent}

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Painel de entregadores</h2>
                <p>Volte para a base operacional sem recarregar a pagina inteira.</p>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={() => navigateTo(entregadoresUrl)}
                disabled={isPending}
              >
                {isPending ? "Carregando..." : "Voltar aos entregadores"}
              </button>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Performance dos entregadores</h2>
                <p>Abra essa visao sem recarregar a tela e confira as regras de alerta.</p>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={() => navigateTo(performanceUrl)}
                disabled={isPending}
              >
                {isPending ? "Abrindo..." : "Verificar Performance"}
              </button>
            </div>
          </section>

          {entregadoresContent}
        </>
      )}
    </>
  );
}
