import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Согласие на обработку ПДн"
};

export default function PersonalDataConsentPage() {
  return (
    <main className="page container section">
      <h1>Согласие на обработку персональных данных</h1>
      <p className="warningText">Текст проходит финальную юридическую вычитку.</p>
      <p>
        Нажимая кнопку оформления заказа и отмечая чекбокс согласия, пользователь подтверждает
        согласие на обработку персональных данных для исполнения заказа и обратной связи.
      </p>
      <p>
        Технически факт согласия фиксируется в заказе: версия текста согласия и время подтверждения.
      </p>
    </main>
  );
}
