"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";

import { createTelegramCampaignAction, type CampaignActionState } from "@/app/campaign-actions";
import { TELEGRAM_GROUP_TARGETS } from "@/lib/telegram-group-targets";

type CampaignRecipientOption = {
  id: string;
  cpf: string;
  nome: string;
  telefone: string | null;
  hotzone: string | null;
  turno: string | null;
  telegram_chat_id: number | null;
  created_at: string;
};

type CampaignTargetMode = "planilha" | "individual" | "grupo_telegram";

type CampaignButton = {
  id: string;
  label: string;
};

type SpreadsheetPreviewRow = {
  cpf: string;
  nome: string;
  status: "com_chat_id" | "sem_chat_id" | "cpf_nao_encontrado";
  nome_base: string | null;
  hotzone: string | null;
  turno: string | null;
};

type SpreadsheetPreview = {
  totalPlanilha: number;
  totalComChatId: number;
  totalSemChatId: number;
  totalCpfNaoEncontrado: number;
  totalEncontradoSemChatId: number;
  rows: SpreadsheetPreviewRow[];
};

type WizardStepId = 1 | 2 | 3 | 4;

const initialState: CampaignActionState = {
  status: "idle",
  message: "",
};

const INITIAL_BUTTONS: CampaignButton[] = [
  { id: "button-1", label: "Sim" },
  { id: "button-2", label: "Nao" },
];

const CAMPAIGN_STEPS: Array<{
  id: WizardStepId;
  title: string;
  description: string;
}> = [
  {
    id: 1,
    title: "Tipo e nome",
    description: "Defina o formato do disparo.",
  },
  {
    id: 2,
    title: "Destinatarios",
    description: "Escolha quem vai receber.",
  },
  {
    id: 3,
    title: "Mensagem",
    description: "Monte o conteudo do envio.",
  },
  {
    id: 4,
    title: "Revisao",
    description: "Confira tudo antes de disparar.",
  },
];

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" className="primary-button" disabled={pending || disabled}>
      {pending ? "Disparando campanha..." : "Confirmar e disparar"}
    </button>
  );
}

function ConfirmModalActions({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { pending } = useFormStatus();

  return (
    <div className="campaign-confirm-actions">
      <button type="button" className="secondary-button" onClick={onCancel} disabled={pending}>
        Voltar
      </button>
      <button type="button" className="primary-button" onClick={onConfirm} disabled={pending}>
        {pending ? "Disparando..." : "Confirmar disparo"}
      </button>
    </div>
  );
}

function getPreviewStatusLabel(status: SpreadsheetPreviewRow["status"]) {
  if (status === "com_chat_id") {
    return "Com chat_id";
  }

  if (status === "sem_chat_id") {
    return "Encontrado sem chat_id";
  }

  return "CPF nao encontrado";
}

function getTargetModeLabel(mode: CampaignTargetMode) {
  if (mode === "individual") {
    return "Individual";
  }

  if (mode === "grupo_telegram") {
    return "Grupo Telegram";
  }

  return "Planilha";
}

function CampaignModeIcon({ mode }: { mode: CampaignTargetMode }) {
  if (mode === "individual") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-3.33 0-6 1.79-6 4v1h12v-1c0-2.21-2.67-4-6-4Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  if (mode === "grupo_telegram") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M8 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3ZM8 13c-2.67 0-5 1.34-5 3v1h10v-1c0-1.66-2.33-3-5-3Zm8 0c-.29 0-.62.02-.97.07A4.76 4.76 0 0 1 17 16v1h4v-1c0-1.66-2.02-3-5-3Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 1.5V9h4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 13h6M9 16h6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TelegramCampaignForm({
  baseRecipients,
}: {
  baseRecipients: CampaignRecipientOption[];
}) {
  const [state, formAction] = useActionState(createTelegramCampaignAction, initialState);
  const formRef = useRef<HTMLFormElement | null>(null);
  const spreadsheetInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const bypassConfirmRef = useRef(false);
  const buttonIdRef = useRef(2);
  const [currentStep, setCurrentStep] = useState<WizardStepId>(1);
  const [campaignName, setCampaignName] = useState("");
  const [message, setMessage] = useState("");
  const [spreadsheetFileName, setSpreadsheetFileName] = useState("");
  const [imageFileName, setImageFileName] = useState("");
  const [targetMode, setTargetMode] = useState<CampaignTargetMode>("planilha");
  const [buttons, setButtons] = useState<CampaignButton[]>(INITIAL_BUTTONS);
  const [useButtons, setUseButtons] = useState(false);
  const [useImage, setUseImage] = useState(false);
  const [search, setSearch] = useState("");
  const [onlyWithChat, setOnlyWithChat] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [preview, setPreview] = useState<SpreadsheetPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const filteredRecipients = useMemo(() => {
    const normalizedQuery = search
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

    return baseRecipients.filter((recipient) => {
      if (onlyWithChat && !recipient.telegram_chat_id) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const haystack = [
        recipient.nome,
        recipient.cpf,
        recipient.telefone || "",
        recipient.hotzone || "",
        recipient.turno || "",
      ]
        .join(" ")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [baseRecipients, onlyWithChat, search]);

  const selectedRecipients = useMemo(
    () => baseRecipients.filter((recipient) => selectedIds.includes(recipient.id)),
    [baseRecipients, selectedIds],
  );
  const selectedRecipient = selectedRecipients[0] || null;
  const selectedRecipientsWithChat = useMemo(
    () => selectedRecipients.filter((recipient) => Boolean(recipient.telegram_chat_id)),
    [selectedRecipients],
  );
  const selectedGroups = useMemo(
    () => TELEGRAM_GROUP_TARGETS.filter((group) => selectedGroupIds.includes(group.id)),
    [selectedGroupIds],
  );
  const filledButtons = useMemo(
    () => buttons.map((button) => button.label.trim()).filter(Boolean),
    [buttons],
  );
  const allButtonsFilled = filledButtons.length === buttons.length;
  const allFilteredSelected =
    filteredRecipients.length > 0 && filteredRecipients.every((recipient) => selectedIds.includes(recipient.id));
  const stepTwoReady =
    targetMode === "planilha"
      ? Boolean(preview)
      : targetMode === "individual"
        ? selectedRecipients.length > 0
        : selectedGroupIds.length > 0;
  const stepThreeReady =
    campaignName.trim().length > 0 &&
    message.trim().length > 0 &&
    (!useButtons || (buttons.length >= 2 && allButtonsFilled));
  const isFlowReady = stepTwoReady && stepThreeReady;
  const confirmationDetails = useMemo(() => {
    if (targetMode === "planilha" && preview) {
      return {
        eyebrow: "Confirmar campanha",
        title: "Revisar disparo da planilha",
        description: "Somente os registros com chat_id vao receber a campanha agora.",
        items: [
          { label: "Achados com chat_id", value: String(preview.totalComChatId) },
          { label: "Encontrados sem chat_id", value: String(preview.totalEncontradoSemChatId) },
          { label: "CPF nao encontrado", value: String(preview.totalCpfNaoEncontrado) },
        ],
      };
    }

    if (targetMode === "individual") {
      return {
        eyebrow: "Confirmar campanha",
        title:
          selectedRecipients.length > 1
            ? "Disparar para destinatarios individuais"
            : "Disparar para destinatario individual",
        description:
          selectedRecipients.length > 1
            ? `${selectedRecipients.length} pessoas selecionadas vao receber esta campanha individualmente no Telegram.`
            : selectedRecipient
              ? `${selectedRecipient.nome} recebera esta campanha no Telegram.`
              : "Revise os destinatarios selecionados antes de disparar.",
        items: [
          { label: "Selecionados", value: String(selectedRecipients.length) },
          { label: "Com chat_id", value: String(selectedRecipientsWithChat.length) },
          {
            label: "Sem chat_id",
            value: String(selectedRecipients.length - selectedRecipientsWithChat.length),
          },
        ],
      };
    }

    return {
      eyebrow: "Confirmar campanha",
      title: "Disparar para grupos do Telegram",
      description: "Os grupos selecionados vao receber a mensagem exatamente como foi escrita.",
      items: [
        { label: "Grupos selecionados", value: String(selectedGroupIds.length) },
        { label: "Imagem anexada", value: useImage ? "Sim" : "Nao" },
        { label: "Botoes", value: "Nao se aplica" },
      ],
    };
  }, [preview, selectedGroupIds.length, selectedRecipient, selectedRecipients.length, selectedRecipientsWithChat.length, targetMode, useImage]);

  const stepCompletion = {
    1: true,
    2: stepTwoReady,
    3: stepThreeReady,
    4: isFlowReady,
  } satisfies Record<WizardStepId, boolean>;

  useEffect(() => {
    if (state.status !== "success") {
      return;
    }

    setCurrentStep(1);
    setCampaignName("");
    setMessage("");
    setSpreadsheetFileName("");
    setImageFileName("");
    setTargetMode("planilha");
    setButtons(INITIAL_BUTTONS);
    setUseButtons(false);
    setUseImage(false);
    setSearch("");
    setOnlyWithChat(false);
    setSelectedIds([]);
    setSelectedGroupIds([]);
    setPreview(null);
    setPreviewError("");
    setIsAnalyzing(false);
    setIsConfirmOpen(false);
    buttonIdRef.current = 2;
    formRef.current?.reset();
  }, [state.status]);

  function resetPreview() {
    setPreview(null);
    setPreviewError("");
  }

  function handleModeChange(mode: CampaignTargetMode) {
    setTargetMode(mode);
    setPreview(null);
    setPreviewError("");
    setIsAnalyzing(false);

    if (mode !== "planilha" && spreadsheetInputRef.current) {
      spreadsheetInputRef.current.value = "";
      setSpreadsheetFileName("");
    }

    if (mode === "individual") {
      setSelectedGroupIds([]);
      return;
    }

    if (mode === "grupo_telegram") {
      setSelectedIds([]);
      setUseButtons(false);
      return;
    }

    setSelectedIds([]);
    setSelectedGroupIds([]);
  }

  function updateButton(index: number, value: string) {
    setButtons((currentButtons) =>
      currentButtons.map((button, buttonIndex) =>
        buttonIndex === index ? { ...button, label: value } : button,
      ),
    );
  }

  function addButton() {
    setButtons((currentButtons) => {
      if (currentButtons.length >= 6) {
        return currentButtons;
      }

      buttonIdRef.current += 1;

      return [
        ...currentButtons,
        {
          id: `button-${buttonIdRef.current}`,
          label: `Opcao ${currentButtons.length + 1}`,
        },
      ];
    });
  }

  function removeButton(index: number) {
    setButtons((currentButtons) =>
      currentButtons.length <= 2
        ? currentButtons
        : currentButtons.filter((_, buttonIndex) => buttonIndex !== index),
    );
  }

  function toggleRecipient(recipientId: string) {
    setSelectedIds((currentIds) =>
      currentIds.includes(recipientId)
        ? currentIds.filter((currentId) => currentId !== recipientId)
        : [...currentIds, recipientId],
    );
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  function selectAllFilteredRecipients() {
    setSelectedIds(
      filteredRecipients
        .map((recipient) => recipient.id)
        .filter((recipientId, index, currentIds) => currentIds.indexOf(recipientId) === index),
    );
  }

  function toggleGroup(groupId: string) {
    setSelectedGroupIds((currentIds) =>
      currentIds.includes(groupId)
        ? currentIds.filter((currentId) => currentId !== groupId)
        : [...currentIds, groupId],
    );
  }

  async function analyzeSpreadsheet() {
    const file = spreadsheetInputRef.current?.files?.[0];

    if (!file) {
      setPreview(null);
      setPreviewError("Selecione a planilha antes de analisar.");
      return;
    }

    setIsAnalyzing(true);
    setPreviewError("");

    try {
      const formData = new FormData();
      formData.append("planilha", file);

      const response = await fetch("/api/telegram-campaigns/preview", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as SpreadsheetPreview | { error?: string };

      if (!response.ok) {
        setPreview(null);
        setPreviewError(
          payload && "error" in payload
            ? payload.error || "Nao foi possivel analisar a planilha."
            : "Nao foi possivel analisar a planilha.",
        );
        return;
      }

      setPreview(payload as SpreadsheetPreview);
    } catch {
      setPreview(null);
      setPreviewError("Nao foi possivel analisar a planilha agora. Tente novamente.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function canAdvanceFromStep(step: WizardStepId) {
    if (step === 1) {
      return true;
    }

    if (step === 2) {
      return stepTwoReady;
    }

    if (step === 3) {
      return stepThreeReady;
    }

    return isFlowReady;
  }

  function goToNextStep() {
    setCurrentStep((current) => Math.min(4, current + 1) as WizardStepId);
  }

  function goToPreviousStep() {
    setCurrentStep((current) => Math.max(1, current - 1) as WizardStepId);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (bypassConfirmRef.current) {
      bypassConfirmRef.current = false;
      return;
    }

    if (!isFlowReady) {
      event.preventDefault();
      if (currentStep !== 4) {
        setCurrentStep(4);
      }
      if (targetMode === "planilha" && !preview) {
        setPreviewError("Analise a planilha antes de confirmar o disparo.");
      }
      return;
    }

    event.preventDefault();
    setPreviewError("");
    setIsConfirmOpen(true);
  }

  function closeConfirmModal() {
    setIsConfirmOpen(false);
  }

  function confirmSubmit() {
    bypassConfirmRef.current = true;
    setIsConfirmOpen(false);
    formRef.current?.requestSubmit();
  }

  return (
    <form ref={formRef} action={formAction} className="hierarchy-form" onSubmit={handleSubmit}>
      <input type="hidden" name="target_mode" value={targetMode} />
      <input
        type="hidden"
        name="buttons_json"
        value={JSON.stringify(useButtons ? buttons.map((button) => button.label) : [])}
      />
      <input type="hidden" name="usar_botoes" value={useButtons ? "true" : "false"} />
      <input type="hidden" name="selected_waitlist_ids" value={JSON.stringify(selectedIds)} />
      <input type="hidden" name="selected_group_ids" value={JSON.stringify(selectedGroupIds)} />

      {state.message ? (
        <div
          className={
            state.status === "success"
              ? "manual-form-feedback manual-form-feedback-success"
              : "manual-form-feedback manual-form-feedback-error"
          }
        >
          <strong>{state.status === "success" ? "Campanha disparada" : "Nao foi possivel disparar"}</strong>
          <span>{state.message}</span>
          {state.status === "success" && state.campaignId ? (
            <Link
              href={`/campanhas-telegram?aba=historico&campaign=${state.campaignId}`}
              className="campaign-feedback-link"
            >
              Abrir campanha disparada
            </Link>
          ) : null}
        </div>
      ) : null}

      <section className="campaign-reference-shell">
        <div className="campaign-stepper campaign-stepper-reference">
          {CAMPAIGN_STEPS.map((step, index) => {
            const isActive = currentStep === step.id;
            const isDone = step.id < currentStep && stepCompletion[step.id];

            return (
              <div key={step.id} className="campaign-step-reference">
                <div
                  className={
                    isActive
                      ? "campaign-step-reference-bullet campaign-step-reference-bullet-active"
                      : isDone
                        ? "campaign-step-reference-bullet campaign-step-reference-bullet-done"
                        : "campaign-step-reference-bullet"
                  }
                >
                  {step.id}
                </div>
                <div className="campaign-step-reference-copy">
                  <strong>{step.title}</strong>
                  <span>{step.description}</span>
                </div>
                {index < CAMPAIGN_STEPS.length - 1 ? <div className="campaign-step-reference-line" /> : null}
              </div>
            );
          })}
        </div>

        <section
          className={
            currentStep === 1
              ? "campaign-card campaign-card-reference"
              : "campaign-card campaign-card-reference campaign-step-hidden"
          }
        >
          <>
              <div className="campaign-card-header">
                <div>
                  <h3>Escolha o tipo de envio</h3>
                  <p className="campaign-card-copy">Selecione como deseja enviar sua mensagem.</p>
                </div>
              </div>

              <div className="campaign-mode-reference-grid">
                {[
                  {
                    mode: "planilha" as const,
                    title: "Planilha",
                    description: "Envio em massa via planilha com CPF ou nome.",
                  },
                  {
                    mode: "individual" as const,
                    title: "Individual",
                    description: "Enviar mensagem para um entregador especifico.",
                  },
                  {
                    mode: "grupo_telegram" as const,
                    title: "Grupo Telegram",
                    description: "Enviar mensagem para grupos oficiais.",
                  },
                ].map((option) => (
                  <button
                    key={option.mode}
                    type="button"
                    className={
                      targetMode === option.mode
                        ? "campaign-mode-reference-card campaign-mode-reference-card-active"
                        : "campaign-mode-reference-card"
                    }
                    onClick={() => handleModeChange(option.mode)}
                  >
                    <span className="campaign-mode-reference-icon">
                      <CampaignModeIcon mode={option.mode} />
                    </span>
                    <div className="campaign-mode-reference-copy">
                      <strong>{option.title}</strong>
                      <span>{option.description}</span>
                    </div>
                    {targetMode === option.mode ? <span className="campaign-mode-reference-check">✓</span> : null}
                  </button>
                ))}
              </div>

              <div className="campaign-reference-tip">
                <strong>Dica:</strong>
                <span>Para envios em massa, recomendamos o uso de planilhas com CPF para maior assertividade.</span>
              </div>
          </>
        </section>

          <section className={currentStep === 2 ? "campaign-card" : "campaign-card campaign-step-hidden"}>
              <div className="campaign-card-header">
                <div>
                  <span className="campaign-section-eyebrow">Etapa 2</span>
                  <h3>Defina os destinatarios do disparo</h3>
                  <p className="campaign-card-copy">
                    {targetMode === "planilha"
                      ? "Envie a planilha, rode a analise e confira o cruzamento antes de seguir."
                      : targetMode === "individual"
                        ? "Busque pessoas da base, selecione em lote e acompanhe quem possui chat_id."
                        : "Escolha um ou mais grupos oficiais para receber a mensagem."}
                  </p>
                </div>
                <div className="campaign-selection-summary">
                  <strong>
                    {targetMode === "planilha"
                      ? preview?.totalComChatId || 0
                      : targetMode === "individual"
                        ? selectedRecipients.length
                        : selectedGroupIds.length}
                  </strong>
                  <span>
                    {targetMode === "planilha"
                      ? "prontos para disparo"
                      : targetMode === "individual"
                        ? selectedRecipients.length === 1
                          ? "selecionado"
                          : "selecionados"
                        : selectedGroupIds.length === 1
                          ? "grupo selecionado"
                          : "grupos selecionados"}
                  </span>
                </div>
              </div>

              {targetMode === "planilha" ? (
                <div className="campaign-step-stack">
                  <input
                    ref={spreadsheetInputRef}
                    className="text-input"
                    type="file"
                    name="planilha"
                    accept=".xlsx,.xls,.csv"
                    required={targetMode === "planilha"}
                    onChange={(event) => {
                      setSpreadsheetFileName(event.currentTarget.files?.[0]?.name || "");
                      resetPreview();
                    }}
                  />
                  <p className="campaign-card-copy">
                    A planilha pode vir com colunas como {"Nome do entregador parceiro"}, {"Numero da identidade"} e {"Nº de telefone do entregador"}.
                    O sistema tenta primeiro CPF e, se estiver vazio ou nao encontrar na base, faz fallback pelo telefone.
                  </p>
                  <div className="campaign-toggle-row">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={analyzeSpreadsheet}
                      disabled={isAnalyzing}
                    >
                      {isAnalyzing ? "Analisando planilha..." : "Analisar planilha"}
                    </button>
                    {spreadsheetFileName ? (
                      <span className="campaign-file-pill">{spreadsheetFileName}</span>
                    ) : null}
                  </div>

                  {preview ? (
                    <>
                      <section className="summary-grid">
                        <div className="summary-card">
                          <h3>Total na planilha</h3>
                          <strong>{preview.totalPlanilha}</strong>
                        </div>
                        <div className="summary-card">
                          <h3>Com chat_id</h3>
                          <strong>{preview.totalComChatId}</strong>
                        </div>
                        <div className="summary-card">
                          <h3>Encontrados sem chat_id</h3>
                          <strong>{preview.totalEncontradoSemChatId}</strong>
                        </div>
                        <div className="summary-card">
                          <h3>CPF nao encontrado</h3>
                          <strong>{preview.totalCpfNaoEncontrado}</strong>
                        </div>
                      </section>

                      <div className="table-wrapper">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Nome da planilha</th>
                              <th>CPF</th>
                              <th>Status</th>
                              <th>Nome na base</th>
                              <th>Hotzone</th>
                              <th>Turno</th>
                            </tr>
                          </thead>
                          <tbody>
                            {preview.rows.map((row) => (
                              <tr key={row.cpf}>
                                <td>{row.nome}</td>
                                <td>{row.cpf}</td>
                                <td>{getPreviewStatusLabel(row.status)}</td>
                                <td>{row.nome_base || "-"}</td>
                                <td>{row.hotzone || "-"}</td>
                                <td>{row.turno || "-"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null}

              {targetMode === "individual" ? (
                <div className="campaign-step-stack">
                  <div className="campaign-search-toolbar campaign-search-toolbar-clean">
                    <input
                      className="text-input courier-search-input"
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Buscar pessoa por nome, CPF, telefone, hotzone ou turno"
                    />
                    <label className="checkbox-card">
                      <input
                        type="checkbox"
                        checked={onlyWithChat}
                        onChange={(event) => setOnlyWithChat(event.target.checked)}
                      />
                      <span>Somente com chat_id</span>
                    </label>
                    {filteredRecipients.length > 0 ? (
                      <button type="button" className="secondary-button" onClick={selectAllFilteredRecipients}>
                        {allFilteredSelected ? "Todos exibidos selecionados" : "Selecionar todos"}
                      </button>
                    ) : null}
                    {selectedRecipients.length > 0 ? (
                      <button type="button" className="secondary-button" onClick={clearSelection}>
                        Limpar
                      </button>
                    ) : null}
                  </div>

                  {selectedRecipients.length > 0 ? (
                    <div className="campaign-recipient-selected">
                      <strong>
                        {selectedRecipients.length === 1
                          ? selectedRecipient?.nome || "1 destinatario selecionado"
                          : `${selectedRecipients.length} destinatarios selecionados`}
                      </strong>
                      <span>
                        {selectedRecipients.length === 1
                          ? `${selectedRecipient?.cpf || "-"} | ${selectedRecipient?.hotzone || "-"} | ${selectedRecipient?.turno || "-"}`
                          : `${selectedRecipientsWithChat.length} com chat_id e ${selectedRecipients.length - selectedRecipientsWithChat.length} sem chat_id`}
                      </span>
                    </div>
                  ) : null}

                  <div className="campaign-recipient-grid">
                    {filteredRecipients.map((recipient) => {
                      const selected = selectedIds.includes(recipient.id);

                      return (
                        <button
                          key={recipient.id}
                          type="button"
                          className={
                            selected
                              ? "campaign-recipient-card campaign-recipient-card-active"
                              : "campaign-recipient-card"
                          }
                          onClick={() => toggleRecipient(recipient.id)}
                        >
                          <div className="campaign-recipient-top">
                            <strong>{recipient.nome}</strong>
                            <span
                              className={
                                recipient.telegram_chat_id
                                  ? "day-chip day-chip-success"
                                  : "day-chip day-chip-muted"
                              }
                            >
                              {recipient.telegram_chat_id ? "Com chat_id" : "Sem chat_id"}
                            </span>
                          </div>
                          <p>CPF: {recipient.cpf}</p>
                          <p>Telefone: {recipient.telefone || "-"}</p>
                          <p>Hotzone: {recipient.hotzone || "-"}</p>
                          <p>Turno: {recipient.turno || "-"}</p>
                        </button>
                      );
                    })}
                  </div>

                  {filteredRecipients.length === 0 ? (
                    <div className="empty-state">
                      <h2>Nenhum destinatario encontrado</h2>
                      <p>Ajuste a busca ou remova o filtro de `chat_id`.</p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {targetMode === "grupo_telegram" ? (
                <div className="campaign-group-grid">
                  {TELEGRAM_GROUP_TARGETS.map((group) => {
                    const selected = selectedGroupIds.includes(group.id);

                    return (
                      <button
                        key={group.id}
                        type="button"
                        className={
                          selected
                            ? "campaign-recipient-card campaign-recipient-card-active"
                            : "campaign-recipient-card"
                        }
                        onClick={() => toggleGroup(group.id)}
                      >
                        <div className="campaign-recipient-top">
                          <strong>{group.nome}</strong>
                          <span className="day-chip day-chip-info">Grupo oficial</span>
                        </div>
                        <p>Hotzone: {group.hotzone}</p>
                        <p>Chat ID: {group.telegram_chat_id}</p>
                      </button>
                    );
                  })}
                </div>
              ) : null}
          </section>

          <section className={currentStep === 3 ? "campaign-card" : "campaign-card campaign-step-hidden"}>
              <div className="campaign-card-header">
                <div>
                  <span className="campaign-section-eyebrow">Etapa 3</span>
                  <h3>Monte a mensagem do disparo</h3>
                  <p className="campaign-card-copy">
                    {targetMode === "grupo_telegram"
                      ? "Nos grupos oficiais, a mensagem vai exatamente como voce escrever."
                      : "Voce pode usar {nome}, {telefone}, {cpf}, {hotzone} e {turno} para personalizar o texto."}
                  </p>
                </div>
              </div>

              <div className="campaign-step-stack">
                <input
                  className="text-input"
                  type="text"
                  name="nome_campanha"
                  placeholder="Nome interno da campanha"
                  value={campaignName}
                  onChange={(event) => setCampaignName(event.target.value)}
                  required
                />
                <textarea
                  className="textarea-input campaign-message-input"
                  name="mensagem"
                  placeholder={
                    targetMode === "grupo_telegram"
                      ? "Ola time, hoje teremos uma operacao especial. Ativem os aplicativos e acompanhem as orientacoes abaixo."
                      : "Ola {nome}, vimos que voce esta agendado para a escala do {turno} na hotzone {hotzone}."
                  }
                  rows={8}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  required
                />

                <div className="campaign-toggle-row">
                  <label className="checkbox-card">
                    <input
                      type="checkbox"
                      checked={useImage}
                      onChange={(event) => {
                        setUseImage(event.target.checked);
                        if (!event.target.checked && imageInputRef.current) {
                          imageInputRef.current.value = "";
                          setImageFileName("");
                        }
                      }}
                    />
                    <span>Adicionar imagem</span>
                  </label>
                  {targetMode !== "grupo_telegram" ? (
                    <label className="checkbox-card">
                      <input
                        type="checkbox"
                        checked={useButtons}
                        onChange={(event) => setUseButtons(event.target.checked)}
                      />
                      <span>Usar botoes</span>
                    </label>
                  ) : null}
                </div>

                {useImage ? (
                  <div className="campaign-card campaign-inline-card">
                    <div className="campaign-card-header">
                      <div>
                        <span className="campaign-section-eyebrow">Imagem</span>
                        <h3>Arquivo do disparo</h3>
                        <p className="campaign-card-copy">Aceita JPG, PNG e WEBP.</p>
                      </div>
                    </div>
                    <input
                      ref={imageInputRef}
                      className="text-input"
                      type="file"
                      name="imagem_campanha"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(event) => setImageFileName(event.currentTarget.files?.[0]?.name || "")}
                    />
                    {imageFileName ? <span className="campaign-file-pill">{imageFileName}</span> : null}
                  </div>
                ) : null}

                {useButtons && targetMode !== "grupo_telegram" ? (
                  <div className="campaign-card campaign-inline-card">
                    <div className="campaign-card-header">
                      <div>
                        <span className="campaign-section-eyebrow">Botoes</span>
                        <h3>Opcoes de resposta</h3>
                        <p className="campaign-card-copy">
                          Use ate 6 opcoes para medir resposta da campanha no relatorio.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={addButton}
                        disabled={buttons.length >= 6}
                      >
                        Adicionar botao
                      </button>
                    </div>

                    <div className="campaign-buttons-grid">
                      {buttons.map((button, index) => {
                        const normalizedLabel = button.label.trim() || `Botao ${index + 1}`;

                        return (
                          <div key={button.id} className="campaign-button-editor-row">
                            <div className="campaign-button-badge">{index + 1}</div>
                            <div className="campaign-button-editor">
                              <input
                                className="text-input campaign-button-input"
                                type="text"
                                value={button.label}
                                onChange={(event) => updateButton(index, event.target.value)}
                                placeholder={`Botao ${index + 1}`}
                                required={useButtons}
                              />
                              <button
                                type="button"
                                className="secondary-button campaign-button-remove"
                                onClick={() => removeButton(index)}
                                disabled={buttons.length <= 2}
                              >
                                Remover
                              </button>
                            </div>
                            <div className="campaign-button-preview-chip">{normalizedLabel}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
          </section>

          <section className={currentStep === 4 ? "campaign-card" : "campaign-card campaign-step-hidden"}>
              <div className="campaign-card-header">
                <div>
                  <span className="campaign-section-eyebrow">Etapa 4</span>
                  <h3>Revisao final do disparo</h3>
                  <p className="campaign-card-copy">
                    Confira os principais pontos da campanha antes de confirmar.
                  </p>
                </div>
              </div>

              <div className="campaign-review-grid">
                {confirmationDetails.items.map((item) => (
                  <div key={item.label} className="campaign-review-card">
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>

              <div className="campaign-review-section">
                <div className="campaign-review-card">
                  <span>Campanha</span>
                  <strong>{campaignName || "Sem nome"}</strong>
                </div>
                <div className="campaign-review-card">
                  <span>Tipo de envio</span>
                  <strong>{getTargetModeLabel(targetMode)}</strong>
                </div>
                <div className="campaign-review-card">
                  <span>Imagem</span>
                  <strong>{useImage ? imageFileName || "Selecionada" : "Nao"}</strong>
                </div>
                <div className="campaign-review-card">
                  <span>Botoes</span>
                  <strong>{useButtons ? `${filledButtons.length} configurados` : "Nao"}</strong>
                </div>
              </div>

              <div className="campaign-message-card campaign-review-message">
                <strong>Mensagem enviada</strong>
                <p>{message || "Digite a mensagem na etapa anterior."}</p>
              </div>

              {targetMode === "individual" && selectedRecipients.length > 0 ? (
                <div className="campaign-card campaign-inline-card">
                  <div className="campaign-card-header">
                    <div>
                      <span className="campaign-section-eyebrow">Destinatarios</span>
                      <h3>Pessoas selecionadas</h3>
                    </div>
                  </div>
                  <div className="campaign-variable-list">
                    {selectedRecipients.slice(0, 12).map((recipient) => (
                      <code key={recipient.id}>{recipient.nome}</code>
                    ))}
                    {selectedRecipients.length > 12 ? <code>+{selectedRecipients.length - 12} pessoas</code> : null}
                  </div>
                </div>
              ) : null}

              {targetMode === "grupo_telegram" && selectedGroups.length > 0 ? (
                <div className="campaign-card campaign-inline-card">
                  <div className="campaign-card-header">
                    <div>
                      <span className="campaign-section-eyebrow">Grupos</span>
                      <h3>Grupos que vao receber</h3>
                    </div>
                  </div>
                  <div className="campaign-variable-list">
                    {selectedGroups.map((group) => (
                      <code key={group.id}>{group.nome}</code>
                    ))}
                  </div>
                </div>
              ) : null}

              {targetMode === "planilha" && preview ? (
                <div className="campaign-card campaign-inline-card">
                  <div className="campaign-card-header">
                    <div>
                      <span className="campaign-section-eyebrow">Planilha</span>
                      <h3>Resultado do cruzamento</h3>
                    </div>
                  </div>
                  <div className="campaign-review-grid">
                    <div className="campaign-review-card">
                      <span>Total na planilha</span>
                      <strong>{preview.totalPlanilha}</strong>
                    </div>
                    <div className="campaign-review-card">
                      <span>Com chat_id</span>
                      <strong>{preview.totalComChatId}</strong>
                    </div>
                    <div className="campaign-review-card">
                      <span>Sem chat_id</span>
                      <strong>{preview.totalEncontradoSemChatId}</strong>
                    </div>
                    <div className="campaign-review-card">
                      <span>CPF nao encontrado</span>
                      <strong>{preview.totalCpfNaoEncontrado}</strong>
                    </div>
                  </div>
                </div>
              ) : null}
          </section>

          <div className="campaign-navigation">
            {currentStep > 1 ? (
              <button type="button" className="secondary-button" onClick={goToPreviousStep}>
                Voltar etapa
              </button>
            ) : (
              <div className="campaign-navigation-spacer" />
            )}

            {currentStep < 4 ? (
              <button
                type="button"
                className="primary-button"
                onClick={goToNextStep}
                disabled={!canAdvanceFromStep(currentStep)}
              >
                Proximo passo
              </button>
            ) : (
              <SubmitButton disabled={!isFlowReady} />
            )}
          </div>

          {previewError ? (
            <p className="manual-form-feedback manual-form-feedback-error">{previewError}</p>
          ) : null}
      </section>

      {isConfirmOpen ? (
        <div className="campaign-confirm-backdrop" role="presentation" onClick={closeConfirmModal}>
          <div
            className="campaign-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="campaign-confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="campaign-confirm-header">
              <div>
                <span className="campaign-section-eyebrow">{confirmationDetails.eyebrow}</span>
                <h3 id="campaign-confirm-title">{confirmationDetails.title}</h3>
                <p className="campaign-card-copy">{confirmationDetails.description}</p>
              </div>
              <button
                type="button"
                className="secondary-button campaign-confirm-close"
                onClick={closeConfirmModal}
              >
                Fechar
              </button>
            </div>

            <div className="campaign-confirm-grid">
              {confirmationDetails.items.map((item) => (
                <div key={item.label} className="campaign-confirm-stat">
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              ))}
            </div>

            <ConfirmModalActions onCancel={closeConfirmModal} onConfirm={confirmSubmit} />
          </div>
        </div>
      ) : null}
    </form>
  );
}
