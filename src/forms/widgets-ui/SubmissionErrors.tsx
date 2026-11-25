import { Alert } from '../../Alert';
import { useFormConfig, type ErrorMessage, joinErrors } from '../index.js';

export interface SubmissionErrorsProps {
  title?: string;
  errors: { [key: string]: ErrorMessage };
  onClose?: () => void;
}

export function SubmissionErrors({
  errors,
  onClose,
  title,
}: SubmissionErrorsProps) {
  const { texts } = useFormConfig();

  const errorMessages = Object.values(errors);

  return (
    <Alert
      intent="error"
      title={title ?? texts['submissionErrors.title']}
      onClose={onClose}
    >
      <ul>
        {errorMessages.map((errorMessage, index) => (
          <li key={index}>{joinErrors([errorMessage], texts)}</li>
        ))}
      </ul>
    </Alert>
  );
}
