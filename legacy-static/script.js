const selectedProductInput = document.getElementById("selectedProduct");
const orderForm = document.getElementById("orderForm");
const productButtons = document.querySelectorAll("[data-name]");

productButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const name = button.getAttribute("data-name");
    if (!name) return;
    selectedProductInput.value = name;
    selectedProductInput.focus();
    document.getElementById("order").scrollIntoView({ behavior: "smooth" });
  });
});

orderForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(orderForm);
  const name = formData.get("name");
  const contact = formData.get("contact");
  const product = formData.get("product");
  const comment = formData.get("comment");

  const message = [
    "Новая заявка с сайта Aurora Handmade",
    `Имя: ${name}`,
    `Контакт: ${contact}`,
    `Интересует: ${product || "-"}`,
    `Комментарий: ${comment || "-"}`,
  ].join("\n");

  // Для реальных продаж подключи отправку в Telegram, CRM или почту через backend.
  alert(`${message}\n\nСейчас заявка показывается локально. Далее подключим реальную отправку.`);
  orderForm.reset();
});
