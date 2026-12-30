import { useStudio } from '../../../store/store';
import './booking-operations.css';
import { type OperationsProps } from '../bookingOperationFields';
import { DelegatedBookingOperations } from '../components/DelegatedBookingOperations';
import { OwnerBookingOperations } from '../components/OwnerBookingOperations';

export function BookingOperations(props: OperationsProps) {
  const { role } = useStudio();
  return role === 'custom' ? (
    <DelegatedBookingOperations {...props} />
  ) : (
    <OwnerBookingOperations {...props} />
  );
}
