import React from 'react';

interface ActionCardProps {
  title: string;
  description: string;
  icon: string;
  buttonText: string;
  premium: boolean;
  onClick: () => void;
}

const ActionCard: React.FC<ActionCardProps> = ({
  title,
  description,
  icon,
  buttonText,
  premium,
  onClick
}) => {
  return (
    <div className={`bg-gray-900 rounded-xl overflow-hidden border ${premium ? 'border-yellow-800' : 'border-gray-800'}`}>
      <div className={`p-4 ${premium ? 'bg-gradient-to-r from-yellow-800 to-yellow-700' : 'bg-gray-950'} border-b ${premium ? 'border-yellow-800' : 'border-gray-800'}`}>
        <div className="flex items-center">
          <span className="text-2xl mr-3">{icon}</span>
          <h3 className="text-lg font-medium">{title}</h3>
          {premium && (
            <span className="ml-auto bg-yellow-600 text-xs px-2 py-1 rounded-full">
              Premium
            </span>
          )}
        </div>
      </div>
      <div className="p-4">
        <p className="text-sm text-gray-300 mb-4">{description}</p>
        <button
          onClick={onClick}
          className={`w-full py-2 px-4 rounded-lg ${
            premium
              ? 'bg-gradient-to-r from-yellow-700 to-yellow-600 hover:from-yellow-600 hover:to-yellow-500 text-white'
              : 'bg-gray-800 hover:bg-gray-700 text-gray-100'
          } transition duration-200`}
        >
          {buttonText}
        </button>
      </div>
    </div>
  );
};

export default ActionCard; 