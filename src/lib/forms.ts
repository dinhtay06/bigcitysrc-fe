import { formValues } from './api.js';
import { button, errorMessage, status } from './dom.js';

/**
 * Gắn nút gửi, dòng trạng thái và xử lý lỗi cho một biểu mẫu.
 * action nhận giá trị biểu mẫu; nếu ném lỗi, thông báo hiện ngay dưới biểu mẫu.
 */
export function wireForm(
  form: HTMLFormElement,
  label: string,
  action: (values: Record<string, string>) => Promise<unknown>,
  options: { style?: string; extra?: Record<string, string>; validate?: (values: Record<string, string>) => string | null } = {},
) {
  const line = status();
  const submit = button(label, options.style ?? 'btn');
  submit.type = 'submit';
  form.append(line, submit);
  form.onsubmit = async (event) => {
    event.preventDefault();
    const values = { ...formValues(form), ...(options.extra ?? {}) };
    const problem = options.validate?.(values);
    if (problem) {
      line.textContent = problem;
      line.classList.add('error');
      return;
    }
    submit.disabled = true;
    line.classList.remove('error');
    line.textContent = 'Đang xử lý…';
    try {
      await action(values);
      if (line.textContent === 'Đang xử lý…') line.textContent = '';
    } catch (error) {
      line.textContent = errorMessage(error);
      line.classList.add('error');
    } finally {
      submit.disabled = false;
    }
  };
  return { status: line, submit };
}
