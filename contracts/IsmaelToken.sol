// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract IsmaelToken is ERC20, ERC20Burnable, ERC20Pausable, Ownable {
    uint256 public constant MAX_SUPPLY = 1000000 * 10**18; // 1 million tokens
    
    event TokensMinted(address indexed to, uint256 amount);
    event TokensBurned(address indexed from, uint256 amount);
    
    constructor(address initialOwner) 
        ERC20("Ismael Token", "ISM") 
        Ownable(initialOwner)
    {
        // Mint 100,000 tokens initiaux au créateur
        _mint(initialOwner, 100000 * 10**18);
    }
    
    // Mint de nouveaux tokens (seulement owner)
    function mint(address to, uint256 amount) public onlyOwner {
        require(totalSupply() + amount <= MAX_SUPPLY, "Max supply exceeded");
        _mint(to, amount);
        emit TokensMinted(to, amount);
    }
    
    // Mettre en pause les transferts (urgence)
    function pause() public onlyOwner {
        _pause();
    }
    
    // Reprendre les transferts
    function unpause() public onlyOwner {
        _unpause();
    }
    
    // Override requis par Solidity
    function _update(address from, address to, uint256 value)
        internal
        override(ERC20, ERC20Pausable)
    {
        super._update(from, to, value);
    }
}

