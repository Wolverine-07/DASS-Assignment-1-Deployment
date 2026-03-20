import { HiExclamationCircle } from 'react-icons/hi';

const EmptyState = ({ icon: Icon = HiExclamationCircle, title, description, action }) => (
  <div className="text-center py-12">
    <Icon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
    <h3 className="text-lg font-medium text-gray-900 mb-2">{title}</h3>
    {description && <p className="text-gray-500 mb-4">{description}</p>}
    {action && action}
  </div>
);

export default EmptyState;
