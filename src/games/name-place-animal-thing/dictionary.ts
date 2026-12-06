import type { NpatCategoryKey, ScriptMode } from './types';

export type CategoryDictionary = Record<NpatCategoryKey, string[]>;

/**
 * Comprehensive A-Z dictionary covering Names, Places (Kerala, India & World),
 * Animals/Birds/Marine life, and Fruits/Objects/Kerala Dishes.
 */
export const NPAT_DICTIONARY_EN: Record<string, CategoryDictionary> = {
  A: {
    name: ['Aarav', 'Abhishek', 'Abraham', 'Adam', 'Adarsh', 'Aditya', 'Afsal', 'Afthah', 'Ajay', 'Ajith', 'Akash', 'Akhil', 'Alan', 'Albert', 'Alex', 'Alice', 'Aliya', 'Amal', 'Aman', 'Amar', 'Amith', 'Ammu', 'Amrutha', 'Anand', 'Ananya', 'Andrew', 'Angel', 'Anil', 'Anitha', 'Anjali', 'Anna', 'Annu', 'Anoop', 'Anthony', 'Anu', 'Appu', 'Archana', 'Arjun', 'Armaan', 'Arthur', 'Arun', 'Arya', 'Asha', 'Ashok', 'Ashwin', 'Aswin', 'Aswathy', 'Atharv', 'Athira', 'Austin', 'Ayesha'],
    place: ['Abu Dhabi', 'Adoor', 'Afghanistan', 'Africa', 'Agatti', 'Agra', 'Ahmedabad', 'Ajmer', 'Alappuzha', 'Alaska', 'Albania', 'Aleppy', 'Algeria', 'Aligarh', 'Allahabad', 'Alleppey', 'Aluva', 'Ambalappuzha', 'America', 'Amritsar', 'Amsterdam', 'Andaman', 'Angamaly', 'Ankara', 'Antarctica', 'Argentina', 'Arizona', 'Armenia', 'Arunachal', 'Asia', 'Assam', 'Athens', 'Atlanta', 'Attingal', 'Auckland', 'Australia', 'Austria', 'Ayodhya'],
    animal: ['Aardvark', 'Albatross', 'Alligator', 'Alpaca', 'Anaconda', 'Angelfish', 'Ant', 'Anteater', 'Antelope', 'Ape', 'Armadillo', 'Ass', 'Axolotl'],
    thing: ['Acorn', 'Aeroplane', 'Airbag', 'Airplane', 'Alarm', 'Album', 'Almirah', 'Almond', 'Aloe', 'Anchor', 'Anklet', 'Antenna', 'Anvil', 'Appam', 'Apple', 'Apricot', 'Apron', 'Aquarium', 'Arch', 'Armchair', 'Armor', 'Arrow', 'Ashtray', 'Atlas', 'Atom', 'Autograph', 'Avial', 'Avocado', 'Axe'],
  },
  B: {
    name: ['Babu', 'Babita', 'Balan', 'Balu', 'Basil', 'Beena', 'Ben', 'Benjamin', 'Bharath', 'Bhavana', 'Biju', 'Bindu', 'Binu', 'Bob', 'Bobby', 'Brendon', 'Brian', 'Bridget', 'Bruce', 'Bruno'],
    place: ['Baghdad', 'Bahamas', 'Bahrain', 'Baku', 'Bali', 'Bandra', 'Bangalore', 'Bangkok', 'Bangladesh', 'Barcelona', 'Baroda', 'Basra', 'Bekal', 'Belgium', 'Belgrade', 'Bengaluru', 'Berlin', 'Bermuda', 'Beypore', 'Bhilai', 'Bhopal', 'Bhubaneswar', 'Bhutan', 'Bihar', 'Bikaner', 'Birmingham', 'Bogota', 'Bolivia', 'Bombay', 'Boston', 'Brazil', 'Brisbane', 'Brussels', 'Budapest', 'Buenos Aires', 'Bulgaria', 'Burma'],
    animal: ['Baboon', 'Badger', 'Bandicoot', 'Barnacle', 'Barracuda', 'Bat', 'Bear', 'Beaver', 'Bee', 'Beetle', 'Bison', 'Blackbird', 'Bluebird', 'Boar', 'Bobcat', 'Buffalo', 'Bug', 'Bull', 'Bulldog', 'Bumblebee', 'Butterfly', 'Buzzard'],
    thing: ['Backpack', 'Badge', 'Bag', 'Bangle', 'Ball', 'Balloon', 'Bamboo', 'Banana', 'Bandage', 'Banjo', 'Banner', 'Barrel', 'Basket', 'Bat', 'Bath', 'Battery', 'Bead', 'Bean', 'Bed', 'Bedspread', 'Bell', 'Belt', 'Bench', 'Beret', 'Berry', 'Bicycle', 'Bike', 'Bin', 'Binoculars', 'Biryani', 'Biscuit', 'Blanket', 'Blender', 'Blouse', 'Board', 'Boat', 'Bolt', 'Bomb', 'Bone', 'Bonsai', 'Book', 'Bookmark', 'Boot', 'Bottle', 'Bow', 'Bowl', 'Box', 'Bracelet', 'Bracket', 'Bread', 'Brick', 'Bridge', 'Briefcase', 'Broom', 'Brush', 'Bubble', 'Bucket', 'Bugle', 'Bulb', 'Bus', 'Butter', 'Button'],
  },
  C: {
    name: ['Caleb', 'Carl', 'Carlos', 'Carol', 'Catherine', 'Chacko', 'Chandan', 'Chandra', 'Charles', 'Charlie', 'Chetan', 'Chinnu', 'Chitra', 'Chris', 'Christian', 'Christina', 'Christopher', 'Cindy', 'Claire', 'Clara', 'Colin', 'Cyriac'],
    place: ['Cairo', 'Calcutta', 'Calgary', 'Calicut', 'California', 'Cambodia', 'Cambridge', 'Canada', 'Canberra', 'Cannanore', 'Cape Town', 'Cardiff', 'Chalakudy', 'Chandigarh', 'Changanassery', 'Chechnya', 'Chengannur', 'Chennai', 'Cherthala', 'Chicago', 'Chile', 'China', 'Chittur', 'Cochin', 'Coimbatore', 'Colombia', 'Colombo', 'Colorado', 'Coorg', 'Copenhagen', 'Costa Rica', 'Croatia', 'Cuba', 'Cuttack', 'Cyprus'],
    animal: ['Camel', 'Canary', 'Capybara', 'Caribou', 'Carp', 'Cat', 'Caterpillar', 'Catfish', 'Cattle', 'Centipede', 'Chameleon', 'Cheetah', 'Chicken', 'Chimpanzee', 'Chinchilla', 'Chipmunk', 'Civet', 'Clam', 'Cobra', 'Cockroach', 'Cod', 'Condor', 'Cougar', 'Cow', 'Coyote', 'Crab', 'Crane', 'Cricket', 'Crocodile', 'Crow', 'Cuckoo'],
    thing: ['Cabbage', 'Cabinet', 'Cable', 'Cactus', 'Cage', 'Cake', 'Calculator', 'Calendar', 'Camera', 'Camp', 'Can', 'Candle', 'Candy', 'Cane', 'Cannon', 'Canoe', 'Canvas', 'Cap', 'Cape', 'Capsule', 'Car', 'Card', 'Cardamom', 'Carpet', 'Carriage', 'Carrot', 'Cart', 'Case', 'Cashew', 'Cassette', 'Castle', 'Cauliflower', 'Ceiling', 'Cellphone', 'Cement', 'Chain', 'Chair', 'Chalk', 'Chandelier', 'Chappathi', 'Charger', 'Chart', 'Chaya', 'Cheese', 'Cherry', 'Chess', 'Chest', 'Chisel', 'Chocolate', 'Chutney', 'Cigar', 'Cinema', 'Cinnamon', 'Circle', 'Clamp', 'Clay', 'Clip', 'Cloak', 'Clock', 'Cloth', 'Cloud', 'Clove', 'Club', 'Coach', 'Coal', 'Coat', 'Coconut', 'Coffee', 'Coin', 'Comb', 'Compass', 'Computer', 'Cone', 'Container', 'Cookie', 'Cooler', 'Copper', 'Coral', 'Cord', 'Cork', 'Corn', 'Cot', 'Cotton', 'Couch', 'Counter', 'Cover', 'Cracker', 'Cradle', 'Crayon', 'Cream', 'Crib', 'Crown', 'Crystal', 'Cube', 'Cucumber', 'Cup', 'Cupboard', 'Curtain', 'Cushion', 'Cycle', 'Cylinder'],
  },
  D: {
    name: ['Daisy', 'Damodar', 'Dan', 'Daniel', 'Darius', 'Darshan', 'David', 'Dean', 'Deepa', 'Deepak', 'Deepika', 'Deepthi', 'Denis', 'Dennis', 'Dev', 'Devan', 'Devi', 'Devika', 'Dhanya', 'Dheeraj', 'Diana', 'Dilip', 'Dinesh', 'Divya', 'Diya', 'Dominic', 'Donald', 'Donna', 'Dora', 'Dorothy', 'Dylan'],
    place: ['Dadra', 'Daman', 'Damascus', 'Darjeeling', 'Darwin', 'Dehradun', 'Delhi', 'Denmark', 'Denver', 'Detroit', 'Devikulam', 'Dhaka', 'Dharwad', 'Doha', 'Dominica', 'Dresden', 'Dubai', 'Dublin', 'Durgapur', 'Dusseldorf'],
    animal: ['Dachshund', 'Dalmatian', 'Deer', 'Dingo', 'Dinosaur', 'Dodo', 'Dog', 'Dolphin', 'Donkey', 'Dormouse', 'Dove', 'Dragonfly', 'Duck', 'Duckling', 'Dugong', 'Dung Beetle'],
    thing: ['Dagger', 'Dahlia', 'Dairy', 'Daisy', 'Dam', 'Dandelion', 'Dart', 'Dashboard', 'Date', 'Dates', 'Deck', 'Decor', 'Desk', 'Desktop', 'Dessert', 'Dial', 'Diamond', 'Diaper', 'Diary', 'Dice', 'Dictionary', 'Diesel', 'Dimple', 'Dinghy', 'Dinner', 'Diode', 'Disc', 'Dish', 'Disk', 'Divan', 'Dock', 'Document', 'Doll', 'Dollar', 'Dome', 'Domino', 'Donut', 'Door', 'Doormat', 'Dosa', 'Doughnut', 'Drain', 'Drape', 'Drawer', 'Dress', 'Drill', 'Drink', 'Drone', 'Dropper', 'Drum', 'Dryer', 'Dumbbell', 'Dustbin', 'Duster', 'Duvet', 'DVD'],
  },
  E: {
    name: ['Earl', 'Edna', 'Edward', 'Edwin', 'Eleanor', 'Elena', 'Eli', 'Elias', 'Elijah', 'Elizabeth', 'Ella', 'Ellen', 'Elliot', 'Elsa', 'Emily', 'Emma', 'Emil', 'Eric', 'Erica', 'Esha', 'Esther', 'Ethan', 'Eva', 'Evan', 'Eve', 'Evelyn', 'Ezekiel'],
    place: ['Edappally', 'Edinburgh', 'Edmonton', 'Egypt', 'El Salvador', 'Eloor', 'England', 'Ernakulam', 'Erode', 'Estonia', 'Ethiopia', 'Ettumanoor', 'Europe', 'Everest'],
    animal: ['Eagle', 'Earthworm', 'Earwig', 'Echidna', 'Eel', 'Egret', 'Eland', 'Elephant', 'Elk', 'Emu'],
    thing: ['Earphone', 'Earring', 'Earth', 'Easel', 'Ebook', 'Egg', 'Eggplant', 'Elastic', 'Elbow', 'Elevator', 'Emerald', 'Emblem', 'Engine', 'Envelope', 'Eraser', 'Escalator', 'Espresso', 'Eucalyptus', 'Eyeglass', 'Eyeliner'],
  },
  F: {
    name: ['Fabiola', 'Faisal', 'Faiz', 'Farah', 'Farhan', 'Fathima', 'Fatima', 'Fazil', 'Felix', 'Feroz', 'Fiona', 'Firoz', 'Flora', 'Florence', 'Francis', 'Frank', 'Franklin', 'Fred', 'Freddy', 'Freya'],
    place: ['Faisalabad', 'Falkland', 'Faridabad', 'Fiji', 'Finland', 'Florence', 'Florida', 'Fort Kochi', 'France', 'Frankfurt', 'Freetown', 'Fukuoka'],
    animal: ['Falcon', 'Ferret', 'Finch', 'Firefly', 'Fish', 'Flamingo', 'Flea', 'Flounder', 'Fly', 'Foal', 'Fox', 'Frog', 'Fruitbat'],
    thing: ['Fabric', 'Fan', 'Faucet', 'Feather', 'Fence', 'Fender', 'Ferry', 'Fiddle', 'Fig', 'File', 'Film', 'Filter', 'Fingernail', 'Fire', 'Firecracker', 'Fireplace', 'Firewood', 'Flag', 'Flame', 'Flannel', 'Flashlight', 'Flask', 'Fleece', 'Flint', 'Flipper', 'Float', 'Clock', 'Floor', 'Floss', 'Flour', 'Flower', 'Flowerpot', 'Flute', 'Foam', 'Foil', 'Folder', 'Fondant', 'Food', 'Football', 'Footpath', 'Forceps', 'Fork', 'Fountain', 'Frame', 'Freezer', 'Fridge', 'Frisbee', 'Frock', 'Fruit', 'Frypan', 'Fuel', 'Funnel', 'Fur', 'Furnace', 'Furniture', 'Fuse'],
  },
  G: {
    name: ['Gabriel', 'Gagan', 'Gajendra', 'Ganesh', 'Ganga', 'Gaurav', 'Gautam', 'Gayathri', 'Geetha', 'George', 'Gerald', 'Gideon', 'Gigi', 'Gilbert', 'Gina', 'Gireesh', 'Girish', 'Gita', 'Gladys', 'Glenn', 'Gloria', 'Gokul', 'Gopal', 'Gopan', 'Gopi', 'Gordon', 'Gouri', 'Grace', 'Graham', 'Grant', 'Greg', 'Gregory', 'Gresham'],
    place: ['Gabon', 'Galapagos', 'Galilee', 'Gambia', 'Gandhinagar', 'Gangtok', 'Gaya', 'Gaza', 'Geneva', 'Genoa', 'Georgia', 'Germany', 'Ghana', 'Ghaziabad', 'Gibraltar', 'Glasgow', 'Goa', 'Gorakhpur', 'Gothenburg', 'Granada', 'Greece', 'Greenland', 'Grenada', 'Guangzhou', 'Guatemala', 'Guinea', 'Gujarat', 'Gulmarg', 'Guntur', 'Gurgaon', 'Guruvayur', 'Guwahati', 'Guyana', 'Gwalior'],
    animal: ['Gazelle', 'Gecko', 'Gerbil', 'Gibbon', 'Giraffe', 'Gnat', 'Gnu', 'Goat', 'Goldfish', 'Goose', 'Gopher', 'Gorilla', 'Grasshopper', 'Greyhound', 'Grizzly', 'Grouse', 'Guanaco', 'Guinea Pig', 'Gull', 'Guppy'],
    thing: ['Gadget', 'Gaiter', 'Gallery', 'Galley', 'Game', 'Garland', 'Garlic', 'Garment', 'Gas', 'Gate', 'Gauge', 'Gauze', 'Gavel', 'Gazebo', 'Gear', 'Gel', 'Gem', 'Generator', 'Ghee', 'Gift', 'Ginger', 'Girder', 'Glass', 'Glasses', 'Glider', 'Glitter', 'Globe', 'Glove', 'Glue', 'Goggles', 'Gold', 'Golf', 'Gong', 'Gourd', 'Gown', 'Grain', 'Gramophone', 'Granite', 'Grape', 'Grapes', 'Graph', 'Grass', 'Grater', 'Gravel', 'Gravy', 'Grenade', 'Grid', 'Grill', 'Grinder', 'Grit', 'Grocery', 'Groundnut', 'Guard', 'Guava', 'Guitar', 'Gum', 'Gun', 'Gutter', 'Gym'],
  },
  H: {
    name: ['Habib', 'Hafiz', 'Hakeem', 'Halima', 'Hamid', 'Hamza', 'Hannah', 'Hans', 'Hari', 'Harish', 'Harold', 'Harsha', 'Harsh', 'Harvey', 'Hasan', 'Hassan', 'Hazel', 'Heather', 'Helen', 'Hema', 'Hemant', 'Henry', 'Herbert', 'Herman', 'Hilda', 'Hima', 'Hitesh', 'Holly', 'Howard', 'Hugh', 'Hugo', 'Hunter', 'Hussain'],
    place: ['Haiti', 'Hamburg', 'Hamilton', 'Hampi', 'Hanoi', 'Haridwar', 'Haripad', 'Haryana', 'Havana', 'Hawaii', 'Helsinki', 'Himachal', 'Himalaya', 'Hiroshima', 'Hobart', 'Holland', 'Hollywood', 'Honduras', 'Hong Kong', 'Honolulu', 'Hooghly', 'Houston', 'Hubli', 'Hungary', 'Hyderabad'],
    animal: ['Haddock', 'Halibut', 'Hamster', 'Hare', 'Harrier', 'Hawk', 'Hedgehog', 'Hen', 'Heron', 'Herring', 'Hippo', 'Hippopotamus', 'Hog', 'Hornet', 'Horse', 'Hound', 'Howler', 'Hummingbird', 'Husky', 'Hyena'],
    thing: ['Hacksaw', 'Hair', 'Hairband', 'Hairbrush', 'Hairpin', 'Halwa', 'Ham', 'Hammer', 'Hammock', 'Hamper', 'Handbag', 'Handcart', 'Handkerchief', 'Handle', 'Hanger', 'Harbour', 'Hardware', 'Harmonica', 'Harmonium', 'Harness', 'Harp', 'Harpoon', 'Hat', 'Hatchet', 'Hay', 'Hazelnut', 'Headband', 'Headlight', 'Headphone', 'Headset', 'Heater', 'Helicopter', 'Helmet', 'Hemp', 'Herb', 'Hibiscus', 'Hinge', 'Hive', 'Hoe', 'Holder', 'Honey', 'Honeycomb', 'Hood', 'Hook', 'Hoop', 'Horn', 'Horsegram', 'Hose', 'Hosiery', 'Hospital', 'Hotel', 'House', 'Houseboat', 'Hub', 'Hurdle', 'Hut', 'Hydrant'],
  },
  I: {
    name: ['Ian', 'Ibrahim', 'Ida', 'Idris', 'Ijaz', 'Ila', 'Imran', 'Ina', 'Indira', 'Indra', 'Indu', 'Iqbal', 'Ira', 'Irene', 'Iris', 'Isaac', 'Isabel', 'Isabella', 'Isha', 'Ishaan', 'Ishani', 'Ismail', 'Ivan', 'Ivory', 'Ivy'],
    place: ['Ibadan', 'Iceland', 'Idaho', 'Idukki', 'Illinois', 'Imphal', 'India', 'Indiana', 'Indonesia', 'Indore', 'Iran', 'Iraq', 'Ireland', 'Irinjalakuda', 'Islamabad', 'Israel', 'Istanbul', 'Itanagar', 'Italy', 'Ivory Coast'],
    animal: ['Ibex', 'Ibis', 'Iguana', 'Impala', 'Insect', 'Irish Setter'],
    thing: ['Ice', 'Icebox', 'Icecream', 'Icicle', 'Icon', 'Idiyappam', 'Idli', 'Idol', 'Igloo', 'Ignition', 'Imli', 'Incense', 'Incubator', 'Index', 'Indigo', 'Inhaler', 'Ink', 'Inkpad', 'Inkpot', 'Inlet', 'Inn', 'Instrument', 'Insulator', 'Invoice', 'Iodine', 'Iron', 'Ironbox', 'Ivory'],
  },
  J: {
    name: ['Jabin', 'Jack', 'Jackie', 'Jackson', 'Jacob', 'Jade', 'Jagadish', 'Jagan', 'Jai', 'Jaison', 'Jake', 'Jamal', 'James', 'Jamie', 'Jamsheed', 'Jana', 'Jane', 'Janet', 'Janice', 'Jasmine', 'Jason', 'Javed', 'Jayan', 'Jayesh', 'Jean', 'Jeff', 'Jeffrey', 'Jenna', 'Jennifer', 'Jenny', 'Jeremiah', 'Jeremy', 'Jerome', 'Jerry', 'Jess', 'Jesse', 'Jessica', 'Jesus', 'Jibin', 'Jill', 'Jim', 'Jimmy', 'Jincy', 'Jinu', 'Jisha', 'Jithin', 'Jo', 'Joan', 'Joanna', 'Job', 'Joby', 'Joe', 'Joel', 'John', 'Johnny', 'Jomon', 'Jonah', 'Jonas', 'Jonathan', 'Jordan', 'Jose', 'Joseph', 'Josh', 'Joshua', 'Joy', 'Joyce', 'Juan', 'Judith', 'Judy', 'Julia', 'Julian', 'Julie', 'Justin', 'Jyothi'],
    place: ['Jabalpur', 'Jacksonville', 'Jaipur', 'Jakarta', 'Jalandhar', 'Jamaica', 'Jammu', 'Jamnagar', 'Jamshedpur', 'Japan', 'Java', 'Jeddah', 'Jerusalem', 'Jhansi', 'Jharkhand', 'Jodhpur', 'Johannesburg', 'Jordan', 'Jorhat', 'Juba', 'Juneau'],
    animal: ['Jackal', 'Jackdaw', 'Jackrabbit', 'Jaguar', 'Jay', 'Jellyfish', 'Jerboa', 'Joey', 'Junco'],
    thing: ['Jack', 'Jacket', 'Jackfruit', 'Jade', 'Jaggery', 'Jail', 'Jam', 'Jamboree', 'Jar', 'Jasmine', 'Javelin', 'Jaw', 'Jeans', 'Jeep', 'Jelly', 'Jersey', 'Jet', 'Jewel', 'Jewellery', 'Jigsaw', 'Jingle', 'Joystick', 'Jug', 'Juice', 'Juicer', 'Jukebox', 'Jumper', 'Junk', 'Jute'],
  },
  K: {
    name: ['Kabeer', 'Kabir', 'Kailash', 'Kajal', 'Kalpana', 'Kalyan', 'Kamal', 'Kamala', 'Kanak', 'Kannan', 'Kanthi', 'Kapil', 'Karan', 'Karen', 'Karim', 'Karthik', 'Karthika', 'Kasim', 'Kasturi', 'Kate', 'Katherine', 'Katie', 'Kaushik', 'Kavita', 'Kavya', 'Kedar', 'Keerthi', 'Keith', 'Kelly', 'Ken', 'Kenneth', 'Kevin', 'Khalid', 'Kiran', 'Kirti', 'Kishan', 'Kishore', 'Krishna', 'Krishnakumar', 'Kriti', 'Krupa', 'Kukku', 'Kumar', 'Kumari', 'Kunal', 'Kunjappan', 'Kunjunni', 'Kuttan', 'Kyle'],
    place: ['Kabul', 'Kakinada', 'Kalamassery', 'Kalady', 'Kalimpong', 'Kalpetta', 'Kalyan', 'Kampala', 'Kanchipuram', 'Kandahar', 'Kangra', 'Kanhangad', 'Kannur', 'Kanpur', 'Kansas', 'Kanyakumari', 'Karachi', 'Karad', 'Karakoram', 'Kargil', 'Karimnagar', 'Karnal', 'Karnataka', 'Karur', 'Kasaragod', 'Kashmir', 'Kathmandu', 'Katihar', 'Kattappana', 'Kavaratti', 'Kayamkulam', 'Kazakhstan', 'Kazhikode', 'Kedarnath', 'Kenya', 'Kerala', 'Khartoum', 'Kochi', 'Kodaikanal', 'Kolar', 'Kolhapur', 'Kolkata', 'Kollam', 'Kondotty', 'Konkan', 'Koothattukulam', 'Korea', 'Kota', 'Kottakkal', 'Kottarakkara', 'Kottayam', 'Kovalam', 'Kozhikode', 'Kuala Lumpur', 'Kumarakom', 'Kumily', 'Kundara', 'Kunnamkulam', 'Kurnool', 'Kurukshetra', 'Kutch', 'Kuwait', 'Kyoto'],
    animal: ['Kangaroo', 'Katydid', 'Kestrel', 'Kingfisher', 'Kinkajou', 'Kite', 'Kitten', 'Kiwi', 'Koala', 'Komodo', 'Kookaburra', 'Krill', 'Kudu'],
    thing: ['Kadai', 'Kajal', 'Kaleidoscope', 'Kalash', 'Kamandalu', 'Kanji', 'Kappa', 'Karate', 'Kart', 'Katana', 'Kayak', 'Kebab', 'Keg', 'Kelp', 'Kennel', 'Kernel', 'Kerosene', 'Ketchup', 'Kettle', 'Key', 'Keyboard', 'Keychain', 'Keyhole', 'Khadi', 'Khaki', 'Kheer', 'Kickstand', 'Kidney', 'Kiln', 'Kilt', 'Kimono', 'Kindle', 'Kiosk', 'Kit', 'Kitchen', 'Kite', 'Kiwi', 'Knapsack', 'Kneepad', 'Knife', 'Knight', 'Knitwear', 'Knob', 'Knocker', 'Knot', 'Kodam', 'Kola', 'Kulfi', 'Kumkum', 'Kurta'],
  },
  L: {
    name: ['Laila', 'Lakshmi', 'Lal', 'Lalith', 'Lalitha', 'Lalu', 'Lance', 'Lara', 'Larry', 'Latha', 'Latika', 'Laura', 'Lauren', 'Laurence', 'Lavanya', 'Lawrence', 'Laxman', 'Laxmi', 'Leah', 'Lee', 'Leela', 'Leena', 'Lekha', 'Leo', 'Leon', 'Leonard', 'Leslie', 'Lester', 'Levi', 'Lewis', 'Liam', 'Lijo', 'Lila', 'Lilian', 'Lily', 'Linda', 'Lincy', 'Lisa', 'Lisha', 'Lloyd', 'Logan', 'Lohit', 'Lokesh', 'Louis', 'Louisa', 'Louise', 'Lucas', 'Lucia', 'Lucy', 'Luke', 'Lydia', 'Lynn'],
    place: ['Ladakh', 'Lagos', 'Lahore', 'Lakshadweep', 'Lalitpur', 'Lancaster', 'Laos', 'Laredo', 'Las Vegas', 'Latvia', 'Lebanon', 'Leeds', 'Leh', 'Leicester', 'Leipzig', 'Liberia', 'Libya', 'Liechtenstein', 'Lima', 'Lincoln', 'Lisbon', 'Lithuania', 'Liverpool', 'Ljubljana', 'London', 'Los Angeles', 'Louisiana', 'Louisville', 'Lucknow', 'Ludhiana', 'Luxembourg', 'Lyon'],
    animal: ['Labrador', 'Ladybug', 'Lamb', 'Lamprey', 'Lark', 'Lemming', 'Lemur', 'Leopard', 'Liger', 'Limpet', 'Lion', 'Lionfish', 'Lizard', 'Llama', 'Lobster', 'Locust', 'Loon', 'Loris', 'Louse', 'Lynx'],
    thing: ['Label', 'Lace', 'Ladder', 'Ladle', 'Lamp', 'Lampshade', 'Lance', 'Lantern', 'Laptop', 'Laser', 'Latch', 'Lathe', 'Laurel', 'Lava', 'Lawnmower', 'Lead', 'Leaf', 'Leaflet', 'Leash', 'Leather', 'Ledger', 'Leek', 'Lemon', 'Lemonade', 'Lens', 'Lentil', 'Letter', 'Letterbox', 'Lettuce', 'Lever', 'Library', 'Lid', 'Lifeboat', 'Lifejacket', 'Lift', 'Light', 'Lightbulb', 'Lighter', 'Lighthouse', 'Lilac', 'Lime', 'Limestone', 'Line', 'Linen', 'Liner', 'Link', 'Lintel', 'Lipstick', 'Liquid', 'List', 'Litchi', 'Litter', 'Loaf', 'Lock', 'Locker', 'Locket', 'Locomotive', 'Log', 'Loincloth', 'Lollipop', 'Loom', 'Loop', 'Lorry', 'Lotion', 'Lotus', 'Loudspeaker', 'Lounge', 'Loupe', 'Luggage', 'Lumber', 'Lunchbox', 'Lungi', 'Lute', 'Lychee'],
  },
  M: {
    name: ['Mabel', 'Madhav', 'Madhavan', 'Madhu', 'Madhuri', 'Madison', 'Maggie', 'Mahesh', 'Mahima', 'Mala', 'Malathi', 'Malavika', 'Malcolm', 'Malini', 'Mallika', 'Mamta', 'Manav', 'Mandeep', 'Mani', 'Manish', 'Manju', 'Manoj', 'Manu', 'Marc', 'Marcus', 'Margaret', 'Maria', 'Marie', 'Marina', 'Mario', 'Marion', 'Mark', 'Marlon', 'Martha', 'Martin', 'Marvin', 'Mary', 'Mason', 'Mathew', 'Mathias', 'Matt', 'Matthew', 'Max', 'Maya', 'Mayank', 'Meena', 'Meenakshi', 'Meera', 'Megha', 'Mehak', 'Melanie', 'Melissa', 'Melvin', 'Menon', 'Merlin', 'Mia', 'Michael', 'Michelle', 'Midhun', 'Mike', 'Milan', 'Mildred', 'Miles', 'Mini', 'Mira', 'Miranda', 'Miriam', 'Mithun', 'Mohan', 'Mohit', 'Molly', 'Mona', 'Monica', 'Monika', 'Morgan', 'Moses', 'Murali', 'Murugan', 'Mustafa', 'Mythili'],
    place: ['Macau', 'Macedonia', 'Madagascar', 'Madurai', 'Madrid', 'Magadan', 'Maharashtra', 'Mahe', 'Maine', 'Malabar', 'Malacca', 'Malappuram', 'Malawi', 'Malaysia', 'Maldives', 'Mali', 'Malta', 'Manali', 'Manama', 'Mancherial', 'Manchester', 'Mandya', 'Mangalore', 'Manhattan', 'Manila', 'Manipur', 'Manjeri', 'Mannar', 'Mannarkkad', 'Mararikulam', 'Marseille', 'Maryland', 'Mathura', 'Mattancherry', 'Mauritius', 'Mavelikara', 'Mecca', 'Medina', 'Meerut', 'Meghalaya', 'Melbourne', 'Memphis', 'Mexico', 'Miami', 'Michigan', 'Milan', 'Milwaukee', 'Minneapolis', 'Mirzapur', 'Mississippi', 'Missouri', 'Mizoram', 'Modena', 'Mohali', 'Moldova', 'Monaco', 'Mongolia', 'Montana', 'Montenegro', 'Montreal', 'Moradabad', 'Morocco', 'Moscow', 'Mozambique', 'Mumbai', 'Munich', 'Munnar', 'Murmansk', 'Muscat', 'Mussoorie', 'Muvattupuzha', 'Muzaffarpur', 'Myanmar', 'Mysore', 'Mysuru'],
    animal: ['Macaw', 'Mackerel', 'Magpie', 'Mallard', 'Mammoth', 'Manatee', 'Mandrill', 'Manta', 'Mantis', 'Marlin', 'Marmot', 'Marten', 'Mastiff', 'Mayfly', 'Meerkat', 'Mink', 'Minnow', 'Mite', 'Mockingbird', 'Mole', 'Mollusk', 'Mongoose', 'Monitor', 'Monkey', 'Moose', 'Mosquito', 'Moth', 'Mouse', 'Mule', 'Muskrat', 'Mussel', 'Mustang', 'Mynah'],
    thing: ['Macaroni', 'Mace', 'Machine', 'Magazine', 'Magnet', 'Magnifier', 'Mail', 'Mailbox', 'Maize', 'Makeup', 'Mallet', 'Mandolin', 'Mango', 'Mangosteen', 'Manhole', 'Manual', 'Map', 'Maple', 'Marble', 'Marker', 'Market', 'Marmalade', 'Mask', 'Mason', 'Mat', 'Match', 'Matchbox', 'Matchstick', 'Mattock', 'Mattress', 'Mayo', 'Maze', 'Medal', 'Medicine', 'Megaphone', 'Melon', 'Memo', 'Menu', 'Mercury', 'Mesh', 'Metal', 'Meter', 'Metronome', 'Microphone', 'Microscope', 'Microwave', 'Milk', 'Mill', 'Millet', 'Mine', 'Mineral', 'Minivan', 'Mint', 'Mirror', 'Missile', 'Mitten', 'Mixer', 'Moat', 'Mobile', 'Model', 'Modem', 'Moisturizer', 'Molar', 'Mold', 'Money', 'Monitor', 'Monocle', 'Mop', 'Moped', 'Mortar', 'Mosaic', 'Motor', 'Motorbike', 'Motorcycle', 'Mould', 'Mount', 'Mousepad', 'Mousetrap', 'Mouthwash', 'Movie', 'Mower', 'Mud', 'Muffin', 'Muffler', 'Mug', 'Mulberry', 'Mural', 'Mushroom', 'Music', 'Musket', 'Mustard', 'Muzzle'],
  },
  N: {
    name: ['Nadia', 'Nadir', 'Nagaraj', 'Nagma', 'Nakul', 'Nalini', 'Namitha', 'Nanda', 'Nandini', 'Nandu', 'Naomi', 'Narayan', 'Narayanan', 'Narendra', 'Naseer', 'Natasha', 'Nathan', 'Nathaniel', 'Naveen', 'Navya', 'Nazir', 'Neel', 'Neelam', 'Neeraj', 'Neethu', 'Neha', 'Neil', 'Nelson', 'Nethra', 'Nicholas', 'Nick', 'Nicole', 'Nidhi', 'Nihal', 'Nikhil', 'Nikita', 'Nila', 'Nilesh', 'Nimisha', 'Nimmy', 'Nina', 'Niranjan', 'Nirmal', 'Nirmala', 'Nisha', 'Nishanth', 'Nithin', 'Nithya', 'Noah', 'Noble', 'Noel', 'Noor', 'Nora', 'Norman', 'Nour', 'Nutan'],
    place: ['Nagaland', 'Nagercoil', 'Nagoya', 'Nagpur', 'Nainital', 'Nairobi', 'Namibia', 'Nanded', 'Nanjing', 'Nantes', 'Naples', 'Narayanganj', 'Nashik', 'Nashville', 'Nassau', 'Nauru', 'Navsari', 'Nebraska', 'Nedumbassery', 'Nellore', 'Nepal', 'Netherlands', 'Nevada', 'New Delhi', 'New York', 'New Zealand', 'Newark', 'Newcastle', 'Neyyattinkara', 'Niagara', 'Nicaragua', 'Nice', 'Nicosia', 'Niger', 'Nigeria', 'Nilambur', 'Nile', 'Nizamabad', 'Noida', 'Norway', 'Norwich', 'Nottingham', 'Nuremberg'],
    animal: ['Narwhal', 'Nautilus', 'Needlefish', 'Nene', 'Newt', 'Nighthawk', 'Nightingale', 'Nilgai', 'Numbat', 'Nutria', 'Nuthatch'],
    thing: ['Nail', 'Nailcutter', 'Napkin', 'Necklace', 'Necktie', 'Nectar', 'Needle', 'Neon', 'Nest', 'Net', 'Newspaper', 'Nib', 'Nickel', 'Nightdress', 'Nightlamp', 'Nightstand', 'Nipple', 'Nitrogen', 'Noodle', 'Noodles', 'Noose', 'Notebook', 'Notepad', 'Novel', 'Nozzle', 'Number', 'Nut', 'Nutcracker', 'Nutmeg', 'Nylon'],
  },
  O: {
    name: ['Obadiah', 'Ojas', 'Olive', 'Oliver', 'Olivia', 'Omar', 'Omana', 'Omkar', 'Oommen', 'Ophelia', 'Orchid', 'Orlando', 'Oscar', 'Osman', 'Oswald', 'Otis', 'Otto', 'Owen'],
    place: ['Oakland', 'Oaxaca', 'Odisha', 'Odessa', 'Ohio', 'Okinawa', 'Oklahoma', 'Oman', 'Omaha', 'Ontario', 'Ooty', 'Oregon', 'Orissa', 'Orlando', 'Osaka', 'Oslo', 'Ottawa', 'Ottapalam', 'Oxford', 'Oxnard'],
    animal: ['Ocelot', 'Octopus', 'Okapi', 'Opossum', 'Orangutan', 'Orca', 'Oriole', 'Oryx', 'Osprey', 'Ostrich', 'Otter', 'Owl', 'Ox', 'Oyster'],
    thing: ['Oar', 'Oat', 'Oatmeal', 'Oats', 'Obelisk', 'Oboe', 'Odometer', 'Oil', 'Oilcan', 'Ointment', 'Okra', 'Olive', 'Omelette', 'Onion', 'Onyx', 'Opal', 'Opener', 'Opera', 'Optic', 'Orange', 'Orchid', 'Ore', 'Organ', 'Origami', 'Ornament', 'Oscilloscope', 'Ottoman', 'Outlet', 'Oven', 'Overall', 'Overcoat', 'Oyster'],
  },
  P: {
    name: ['Pablo', 'Padma', 'Padmanabhan', 'Palak', 'Pallavi', 'Pamela', 'Pankaj', 'Paola', 'Parag', 'Paresh', 'Parth', 'Parvathy', 'Pat', 'Patricia', 'Patrick', 'Paul', 'Paula', 'Paulose', 'Pavan', 'Payal', 'Pearl', 'Pedro', 'Peggy', 'Penelope', 'Penny', 'Peter', 'Philip', 'Phillip', 'Phoebe', 'Phyllis', 'Pinki', 'Piyush', 'Pooja', 'Poonam', 'Prabha', 'Prabhakar', 'Pradeep', 'Praful', 'Prakash', 'Pramod', 'Pranav', 'Prashant', 'Prashanth', 'Pratap', 'Prateek', 'Prathibha', 'Praveen', 'Preethi', 'Preeti', 'Prem', 'Prema', 'Princy', 'Pritam', 'Prithvi', 'Priya', 'Priyanka', 'Puja', 'Punit', 'Purvi', 'Pushpa'],
    place: ['Pacific', 'Padua', 'Pahalgam', 'Pakistan', 'Pala', 'Palakkad', 'Palani', 'Palermo', 'Palestine', 'Pali', 'Palm Springs', 'Panama', 'Panaji', 'Panchgani', 'Pandalam', 'Panipat', 'Papua', 'Paraguay', 'Paravur', 'Paris', 'Patiala', 'Patna', 'Payyanur', 'Peking', 'Pennsylvania', 'Perinthalmanna', 'Perth', 'Peru', 'Perumbavoor', 'Peshawar', 'Philadelphia', 'Philippines', 'Phoenix', 'Pisa', 'Pittsburgh', 'Poland', 'Pollachi', 'Pondicherry', 'Ponnani', 'Poona', 'Portland', 'Portugal', 'Prague', 'Pretoria', 'Puducherry', 'Punalur', 'Pune', 'Punjab', 'Puri', 'Pushkar', 'Pyongyang'],
    animal: ['Panda', 'Pangolin', 'Panther', 'Parakeet', 'Parrot', 'Partridge', 'Peacock', 'Peafowl', 'Pelican', 'Penguin', 'Perch', 'Petrel', 'Pheasant', 'Pig', 'Pigeon', 'Pike', 'Piranha', 'Platypus', 'Plover', 'Pointer', 'Polar Bear', 'Polecat', 'Pony', 'Poodle', 'Porcupine', 'Porpoise', 'Possum', 'Prawn', 'Puffin', 'Pug', 'Puma', 'Pup', 'Puppy', 'Python'],
    thing: ['Package', 'Packet', 'Pad', 'Paddle', 'Padlock', 'Page', 'Pager', 'Pail', 'Paint', 'Paintbrush', 'Painting', 'Pajamas', 'Palace', 'Palette', 'Palm', 'Pan', 'Pancake', 'Pane', 'Panel', 'Pansy', 'Pant', 'Panther', 'Pantry', 'Pants', 'Papaya', 'Paper', 'Paperclip', 'Paperweight', 'Parachute', 'Parasol', 'Parcel', 'Parchment', 'Parotta', 'Parsley', 'Part', 'Pasta', 'Paste', 'Pastry', 'Patch', 'Path', 'Patio', 'Pattern', 'Pavement', 'Pavilion', 'Paw', 'Payasam', 'Pea', 'Peach', 'Peanut', 'Pear', 'Pearl', 'Pebble', 'Pecan', 'Pedal', 'Pedestal', 'Peel', 'Peeler', 'Peg', 'Pellet', 'Pen', 'Pencil', 'Pendant', 'Pendulum', 'Pennant', 'Penny', 'Pepper', 'Peppermint', 'Perfume', 'Pergola', 'Periscope', 'Pestle', 'Petal', 'Petrol', 'Petticoat', 'Pew', 'Phone', 'Photo', 'Photograph', 'Piano', 'Pick', 'Pickaxe', 'Pickle', 'Pickup', 'Picnic', 'Picture', 'Pie', 'Piece', 'Pier', 'Piggybank', 'Pillow', 'Pillowcase', 'Pin', 'Pinafore', 'Pincers', 'Pine', 'Pineapple', 'Pinecone', 'Pingpong', 'Pinion', 'Pinwheel', 'Pipe', 'Pistol', 'Piston', 'Pit', 'Pitcher', 'Pizza', 'Placemat', 'Plane', 'Planer', 'Planet', 'Plank', 'Plant', 'Planter', 'Plaque', 'Plaster', 'Plastic', 'Plate', 'Platform', 'Platter', 'Playground', 'Playpen', 'Pliers', 'Plough', 'Plow', 'Plug', 'Plum', 'Plumb', 'Plunger', 'Plush', 'Plywood', 'Pocket', 'Pocketbook', 'Pod', 'Podium', 'Pointer', 'Poker', 'Pole', 'Polish', 'Pollen', 'Polo', 'Polyester', 'Pomegranate', 'Pomelo', 'Poncho', 'Pond', 'Pontoon', 'Pool', 'Popcorn', 'Poplar', 'Poppy', 'Porcelain', 'Porch', 'Porridge', 'Port', 'Portal', 'Portfolio', 'Porthole', 'Portrait', 'Post', 'Postcard', 'Poster', 'Pot', 'Potato', 'Pottery', 'Pouch', 'Poultry', 'Pound', 'Powder', 'Pram', 'Prawn', 'Present', 'Press', 'Pretzel', 'Primer', 'Printer', 'Prism', 'Prize', 'Probe', 'Projector', 'Prop', 'Propeller', 'Prune', 'Pudding', 'Puddle', 'Puff', 'Pulley', 'Pullover', 'Pulp', 'Pulpit', 'Pump', 'Pumpkin', 'Punch', 'Puppet', 'Purse', 'Pushpin', 'Puttu', 'Puzzle', 'Pyramid'],
  },
  Q: {
    name: ['Qadir', 'Qasim', 'Quentin', 'Quincy', 'Quinn', 'Quinton', 'Qureshi'],
    place: ['Qatar', 'Qingdao', 'Quebec', 'Queenstown', 'Queensland', 'Quetta', 'Quezon', 'Quilon', 'Quito'],
    animal: ['Quagga', 'Quail', 'Queen Bee', 'Quetzal', 'Quokka', 'Quoll'],
    thing: ['Quadrant', 'Quartz', 'Queen', 'Question', 'Queue', 'Quiche', 'Quill', 'Quilt', 'Quince', 'Quinine', 'Quiver', 'Quota', 'Quote'],
  },
  R: {
    name: ['Rabia', 'Rachael', 'Rachel', 'Radha', 'Radhika', 'Rafael', 'Raghav', 'Raghavan', 'Raghu', 'Rahim', 'Rahul', 'Raj', 'Raja', 'Rajani', 'Rajat', 'Rajeev', 'Rajesh', 'Rajeshwari', 'Rajini', 'Rajiv', 'Raju', 'Rakesh', 'Ram', 'Rama', 'Raman', 'Ramesh', 'Ramya', 'Rana', 'Randall', 'Randy', 'Rani', 'Ranjit', 'Ranjith', 'Rashid', 'Rashmi', 'Ratheesh', 'Ravi', 'Ravindra', 'Ray', 'Raymond', 'Raza', 'Reba', 'Rebecca', 'Reema', 'Reena', 'Reetha', 'Reggie', 'Regina', 'Rekha', 'Rema', 'Ramesh', 'Remya', 'Renjith', 'Renu', 'Renuka', 'Reshma', 'Reva', 'Revathi', 'Rex', 'Rhea', 'Rhonda', 'Ria', 'Riaz', 'Richard', 'Rick', 'Ricky', 'Riddhi', 'Rihanna', 'Riju', 'Rina', 'Rinku', 'Rishi', 'Rishabh', 'Rita', 'Ritesh', 'Ritu', 'Riya', 'Rob', 'Robert', 'Robin', 'Robyn', 'Rocky', 'Rodney', 'Roger', 'Rohan', 'Rohini', 'Rohit', 'Roland', 'Rolf', 'Roma', 'Roman', 'Romeo', 'Ron', 'Ronald', 'Rony', 'Rosa', 'Rosalie', 'Rose', 'Rosemary', 'Roshni', 'Ross', 'Roy', 'Ruby', 'Ruchi', 'Rudra', 'Rukmini', 'Rupert', 'Russell', 'Ruth', 'Ryan'],
    place: ['Rabat', 'Raichur', 'Raigarh', 'Raipur', 'Rajahmundry', 'Rajasthan', 'Rajkot', 'Rajouri', 'Raleigh', 'Ramanathapuram', 'Rameswaram', 'Ramnad', 'Rampur', 'Ranchi', 'Rangoon', 'Ranikhet', 'Ranni', 'Ratlam', 'Ratnagiri', 'Rawalpindi', 'Reading', 'Recife', 'Red Sea', 'Reno', 'Rewa', 'Reykjavik', 'Rhode Island', 'Rhodes', 'Richmond', 'Riga', 'Rio', 'Rishikesh', 'Riyadh', 'Rohtak', 'Romania', 'Rome', 'Rosario', 'Rotterdam', 'Rourkela', 'Russia', 'Rwanda'],
    animal: ['Rabbit', 'Raccoon', 'Racer', 'Ragdoll', 'Ram', 'Rat', 'Rattlesnake', 'Raven', 'Ray', 'Red Panda', 'Reindeer', 'Reptile', 'Retriever', 'Rhea', 'Rhino', 'Rhinoceros', 'Roadrunner', 'Robin', 'Rockfish', 'Rodent', 'Rooster', 'Rottweiler'],
    thing: ['Racket', 'Rack', 'Radar', 'Radiator', 'Radio', 'Radish', 'Raft', 'Rag', 'Rail', 'Railing', 'Railroad', 'Railway', 'Rain', 'Rainbow', 'Raincoat', 'Raisin', 'Rake', 'Rambutan', 'Ramp', 'Range', 'Rasp', 'Raspberry', 'Ratchet', 'Ration', 'Rattle', 'Razor', 'Reactor', 'Reader', 'Recliner', 'Record', 'Recorder', 'Rectangle', 'Reel', 'Reflector', 'Refrigerator', 'Register', 'Rein', 'Relay', 'Relic', 'Relish', 'Remote', 'Resin', 'Respirator', 'Rest', 'Retainer', 'Revolver', 'Ribbon', 'Rice', 'Rickshaw', 'Riddle', 'Rifle', 'Rig', 'Rim', 'Ring', 'Rink', 'Rivet', 'Road', 'Roast', 'Roaster', 'Robe', 'Robot', 'Rock', 'Rocket', 'Rockingchair', 'Rod', 'Roller', 'Roof', 'Room', 'Root', 'Rope', 'Rosary', 'Rose', 'Rosemary', 'Rosewater', 'Rotor', 'Rouge', 'Router', 'Rowboat', 'Rubber', 'Rubbish', 'Ruby', 'Rucksack', 'Rudder', 'Rug', 'Ruler', 'Rum', 'Runway', 'Rusk', 'Rust'],
  },
  S: {
    name: ['Sabeena', 'Sabitha', 'Sachin', 'Sadanand', 'Sadiq', 'Sagar', 'Sahil', 'Sai', 'Saif', 'Sajeev', 'Saji', 'Sajid', 'Sajith', 'Sakshi', 'Saleem', 'Salim', 'Salma', 'Salman', 'Sam', 'Samantha', 'Sameer', 'Samira', 'Samson', 'Samuel', 'Sana', 'Sandeep', 'Sandhya', 'Sandra', 'Sandy', 'Sangeetha', 'Sanjay', 'Sanjeev', 'Sanjith', 'Santhosh', 'Santosh', 'Sapna', 'Sara', 'Sarah', 'Saranya', 'Saraswati', 'Sarath', 'Sarita', 'Saroj', 'Saroja', 'Sashi', 'Sathish', 'Satish', 'Satyam', 'Saurabh', 'Savita', 'Savitri', 'Sayed', 'Scott', 'Sean', 'Sebastian', 'Seema', 'Selena', 'Selma', 'Selvam', 'Sen', 'Serena', 'Seth', 'Sethu', 'Shabana', 'Shabir', 'Shafi', 'Shah', 'Shahid', 'Shaji', 'Shakila', 'Shalini', 'Sham', 'Shameer', 'Shamim', 'Shankar', 'Shankaran', 'Shannon', 'Shanthi', 'Shanti', 'Sharath', 'Sharda', 'Shari', 'Sharif', 'Sharma', 'Sharon', 'Shashi', 'Shazia', 'Sheeba', 'Sheela', 'Sheena', 'Sheetal', 'Shekhar', 'Shelley', 'Sherin', 'Shibu', 'Shikha', 'Shilpa', 'Shine', 'Shinu', 'Shirley', 'Shiva', 'Shivani', 'Shobha', 'Shreya', 'Shreyas', 'Shruti', 'Shyam', 'Shyama', 'Sid', 'Siddharth', 'Siddhartha', 'Sidhu', 'Sijo', 'Silpa', 'Simi', 'Simon', 'Simran', 'Sindhu', 'Sinu', 'Sita', 'Siva', 'Sivan', 'Sivakumar', 'Smitha', 'Smriti', 'Sneha', 'Sobha', 'Sofia', 'Sohan', 'Sohail', 'Soman', 'Sonali', 'Sonia', 'Sonu', 'Sophia', 'Sophie', 'Soumya', 'Sourav', 'Sowmya', 'Sree', 'Sreedhar', 'Sreeja', 'Sreejith', 'Sreekumar', 'Sreelakshmi', 'Sreenath', 'Sreerag', 'Sri', 'Sridhar', 'Srikanth', 'Srinivas', 'Srishti', 'Sruthy', 'Stacy', 'Stanley', 'Steffi', 'Stella', 'Stephanie', 'Stephen', 'Steve', 'Steven', 'Stewart', 'Stuart', 'Subhash', 'Subin', 'Subramanian', 'Sucheta', 'Suchitra', 'Sudha', 'Sudheer', 'Sudhir', 'Sue', 'Suhail', 'Suhas', 'Sujata', 'Sujatha', 'Sujith', 'Sukanya', 'Sukhdev', 'Sukumaran', 'Sulekha', 'Sulochana', 'Suman', 'Sumathi', 'Sumeet', 'Sumesh', 'Sumi', 'Sumit', 'Sumitra', 'Sunaina', 'Sundar', 'Sunder', 'Sunil', 'Sunita', 'Sunitha', 'Sunny', 'Supriya', 'Sura', 'Suraj', 'Surekha', 'Suresh', 'Surya', 'Suryan', 'Susan', 'Susanna', 'Susheel', 'Sushil', 'Sushma', 'Sushmita', 'Suvarna', 'Suzanne', 'Swapna', 'Swathi', 'Swati', 'Sweeti', 'Syam', 'Syed', 'Sylvia'],
    place: ['Sabarimala', 'Sacramento', 'Sagar', 'Sahara', 'Saharanpur', 'Saigon', 'Salem', 'Salzburg', 'Samarkand', 'Samoa', 'San Antonio', 'San Diego', 'San Francisco', 'San Jose', 'San Juan', 'Sanaa', 'Sangli', 'Santa Cruz', 'Santiago', 'Santo Domingo', 'Sao Paulo', 'Sapporo', 'Sarajevo', 'Sarasota', 'Sarnath', 'Saskatoon', 'Satara', 'Satna', 'Saudi Arabia', 'Savannah', 'Scotland', 'Seattle', 'Secunderabad', 'Senegal', 'Seoul', 'Serbia', 'Seville', 'Seychelles', 'Shanghai', 'Sharjah', 'Shillong', 'Shimla', 'Shiraz', 'Shirdi', 'Sholapur', 'Shornur', 'Siberia', 'Sicily', 'Sierra Leone', 'Sikkim', 'Silchar', 'Siliguri', 'Simla', 'Sindh', 'Singapore', 'Sirsa', 'Sitapur', 'Sivakasi', 'Slovakia', 'Slovenia', 'Sofia', 'Solapur', 'Somalia', 'Sonepat', 'South Africa', 'Spain', 'Sri Lanka', 'Srinagar', 'Stockholm', 'Strasbourg', 'Stuttgart', 'Sudan', 'Suez', 'Sulthan Bathery', 'Sumatra', 'Surat', 'Suriname', 'Suva', 'Swaziland', 'Sweden', 'Switzerland', 'Sydney', 'Syria'],
    animal: ['Salamander', 'Salmon', 'Sandpiper', 'Sardine', 'Sawfish', 'Scallop', 'Scorpion', 'Seahorse', 'Seal', 'Serval', 'Shark', 'Sheep', 'Shrew', 'Shrimp', 'Siamese', 'Siberian Husky', 'Silkworm', 'Silverfish', 'Skunk', 'Sloth', 'Slug', 'Snail', 'Snake', 'Snapper', 'Snipe', 'Snow Leopard', 'Sole', 'Sparrow', 'Spider', 'Sponge', 'Spoonbill', 'Sprat', 'Squid', 'Squirrel', 'Starfish', 'Starling', 'Steer', 'Stingray', 'Stoat', 'Stork', 'Sturgeon', 'Sunbird', 'Swallow', 'Swan', 'Swordfish'],
    thing: ['Sack', 'Saddle', 'Sadya', 'Safe', 'Safety Pin', 'Saffron', 'Sail', 'Sailboat', 'Salad', 'Salami', 'Salt', 'Saltshaker', 'Salwar', 'Sambar', 'Samosa', 'Sampler', 'Sand', 'Sandal', 'Sandals', 'Sandbag', 'Sandbox', 'Sandpaper', 'Sandwich', 'Saree', 'Sari', 'Sash', 'Satchel', 'Satellite', 'Satin', 'Sauce', 'Saucepan', 'Saucer', 'Sausage', 'Saw', 'Saxophone', 'Scaffold', 'Scale', 'Scalpel', 'Scanner', 'Scarf', 'Scissor', 'Scissors', 'Scoop', 'Scooter', 'Scoreboard', 'Scraper', 'Screen', 'Screw', 'Screwdriver', 'Scroll', 'Sculpture', 'Scythe', 'Seal', 'Seashell', 'Seat', 'Seatbelt', 'Secateurs', 'Seed', 'Seesaw', 'Sensor', 'Separator', 'Sequins', 'Serum', 'Server', 'Sesame', 'Set', 'Settee', 'Sewer', 'Shack', 'Shade', 'Shaker', 'Shampoo', 'Shank', 'Shaper', 'Share', 'Sharpener', 'Shaver', 'Shawl', 'Shears', 'Sheath', 'Shed', 'Sheet', 'Shelf', 'Shell', 'Shelter', 'Shield', 'Shift', 'Shingle', 'Ship', 'Shirt', 'Shoe', 'Shoelace', 'Shop', 'Short', 'Shorts', 'Shotgun', 'Shovel', 'Shower', 'Shredder', 'Shrine', 'Shroud', 'Shutter', 'Shuttle', 'Shuttlecock', 'Sickle', 'Sieve', 'Sign', 'Signal', 'Signboard', 'Silencer', 'Silk', 'Sill', 'Silver', 'Sink', 'Siren', 'Sitar', 'Skate', 'Skateboard', 'Skates', 'Skewer', 'Ski', 'Skillet', 'Skimmer', 'Skin', 'Skip', 'Skirt', 'Skull', 'Skylight', 'Slab', 'Slack', 'Slacks', 'Slate', 'Sledge', 'Sledgehammer', 'Sleepingbag', 'Sleeve', 'Sleigh', 'Slice', 'Slicer', 'Slide', 'Sling', 'Slingshot', 'Slipper', 'Slippers', 'Slit', 'Slot', 'Smock', 'Smoke', 'Snack', 'Snap', 'Snare', 'Snorkel', 'Snow', 'Snowball', 'Snowboard', 'Snowman', 'Snowmobile', 'Snowplow', 'Soap', 'Soapbox', 'Soccer', 'Sock', 'Socket', 'Socks', 'Soda', 'Sofa', 'Soil', 'Solder', 'Sole', 'Sombrero', 'Song', 'Soot', 'Sorghum', 'Soup', 'Souvenir', 'Soybean', 'Spade', 'Spaghetti', 'Spanner', 'Spark', 'Sparkler', 'Spatula', 'Speaker', 'Spear', 'Spectacles', 'Speedboat', 'Sphere', 'Spice', 'Spike', 'Spinach', 'Spindle', 'Spine', 'Spinner', 'Spiral', 'Sponge', 'Spool', 'Spoon', 'Spotlight', 'Spout', 'Spray', 'Sprayer', 'Spread', 'Spring', 'Sprinkler', 'Sprocket', 'Sprout', 'Spur', 'Spyglass', 'Square', 'Squash', 'Squeegee', 'Stabilizer', 'Stack', 'Stadium', 'Staff', 'Stage', 'Stain', 'Stair', 'Staircase', 'Stairs', 'Stake', 'Stall', 'Stamp', 'Stand', 'Standard', 'Staple', 'Stapler', 'Star', 'Starch', 'Statue', 'Steak', 'Steam', 'Steamer', 'Steel', 'Steering', 'Stem', 'Stencil', 'Step', 'Stepladder', 'Stereo', 'Sterilizer', 'Stew', 'Stick', 'Sticker', 'Stilt', 'Stirrer', 'Stirrup', 'Stitch', 'Stock', 'Stocking', 'Stockings', 'Stone', 'Stool', 'Stopper', 'Stopwatch', 'Storage', 'Store', 'Stove', 'Strainer', 'Strap', 'Straw', 'Strawberry', 'Stream', 'Streamer', 'Streetlight', 'Stretcher', 'String', 'Strip', 'Strobe', 'Stroller', 'Struct', 'Studio', 'Study', 'Stuff', 'Stump', 'Stylus', 'Submarine', 'Subway', 'Sugar', 'Sugarcane', 'Suit', 'Suitcase', 'Sulfur', 'Sun', 'Sunblock', 'Sundial', 'Sunflower', 'Sunglass', 'Sunglasses', 'Sunscreen', 'Sunshine', 'Supper', 'Supplement', 'Support', 'Surfboard', 'Suspender', 'Swab', 'Swag', 'Sweater', 'Sweatshirt', 'Sweeper', 'Sweet', 'Sweets', 'Swimsuit', 'Swing', 'Switch', 'Switchboard', 'Swivel', 'Sword', 'Syringe', 'Syrup', 'System'],
  },
  T: {
    name: ['Tabitha', 'Tahir', 'Taj', 'Tamanna', 'Tamara', 'Tammy', 'Tanaya', 'Tania', 'Tanisha', 'Tanmay', 'Tanu', 'Tanuja', 'Tanvi', 'Tanya', 'Tapan', 'Tara', 'Taran', 'Tarik', 'Tariq', 'Tarun', 'Tasha', 'Taslim', 'Tate', 'Taylor', 'Ted', 'Teddy', 'Teena', 'Tej', 'Tejas', 'Teresa', 'Terrence', 'Terry', 'Tessa', 'Thampi', 'Thankappan', 'Thara', 'Thelma', 'Theo', 'Theodore', 'Theresa', 'Thomas', 'Thompson', 'Tiffany', 'Tim', 'Timothy', 'Tina', 'Tintu', 'Tipu', 'Titus', 'Toby', 'Todd', 'Tom', 'Tomas', 'Tommy', 'Toni', 'Tony', 'Tracey', 'Tracy', 'Travis', 'Trent', 'Trevor', 'Tricia', 'Trilok', 'Trisha', 'Tristan', 'Troy', 'Trupti', 'Tucker', 'Tulasi', 'Tulsi', 'Tushar', 'Tyler', 'Tyron', 'Tyrone'],
    place: ['Tabriz', 'Tacoma', 'Tahiti', 'Taipei', 'Taiwan', 'Tajikistan', 'Taliparamba', 'Tallinn', 'Tambaram', 'Tamil Nadu', 'Tampa', 'Tampere', 'Tangier', 'Tanjore', 'Tanzania', 'Tarapur', 'Tashkent', 'Tasmania', 'Tbilisi', 'Tehran', 'Tel Aviv', 'Telangana', 'Tellicherry', 'Tennessee', 'Texas', 'Tezpur', 'Thailand', 'Thalassery', 'Thamarassery', 'Thane', 'Thanjavur', 'The Hague', 'Thekkady', 'Thessaloniki', 'Thimphu', 'Thiruvalla', 'Thiruvananthapuram', 'Thodupuzha', 'Thoothukudi', 'Thrissur', 'Thrippunithura', 'Thumba', 'Tianjin', 'Tibet', 'Tijuana', 'Timbuktu', 'Tirana', 'Tiruchirappalli', 'Tirunelveli', 'Tirupati', 'Tiruppur', 'Tirur', 'Tiruvalla', 'Togo', 'Tokyo', 'Toledo', 'Tonga', 'Topeka', 'Toronto', 'Toulouse', 'Townsville', 'Toyama', 'Trabzon', 'Trenton', 'Trichy', 'Trieste', 'Trinidad', 'Tripoli', 'Tripura', 'Trivandrum', 'Tromso', 'Trondheim', 'Troy', 'Tucson', 'Tulsa', 'Tunis', 'Tunisia', 'Turin', 'Turkey', 'Turkmenistan', 'Turks', 'Tuvalu', 'Tuzla'],
    animal: ['Tadpole', 'Tahr', 'Taipan', 'Tamarin', 'Tanager', 'Tapir', 'Tarantula', 'Tarsier', 'Tasmanian Devil', 'Teal', 'Tenrec', 'Termite', 'Tern', 'Terrapin', 'Terrier', 'Tetra', 'Thorny Devil', 'Thrush', 'Tick', 'Tiger', 'Tilapia', 'Toad', 'Tortoise', 'Toucan', 'Towhee', 'Treefrog', 'Trout', 'Tuatara', 'Tuna', 'Turkey', 'Turtle', 'Turtledove'],
    thing: ['Tab', 'Table', 'Tablecloth', 'Tablet', 'Tack', 'Tackle', 'Taco', 'Tag', 'Tail', 'Taillight', 'Talc', 'Talisman', 'Tallow', 'Tamarind', 'Tambourine', 'Tampon', 'Tank', 'Tanker', 'Tap', 'Tape', 'Tapestry', 'Tapioca', 'Taro', 'Tarp', 'Tarpaulin', 'Tart', 'Tassel', 'Tea', 'Teabag', 'Teacup', 'Teakettle', 'Teapot', 'Teaspoon', 'Teddy', 'Teeth', 'Telegraph', 'Telephone', 'Telescope', 'Television', 'Temple', 'Tennis', 'Tent', 'Terminal', 'Terrace', 'Terracotta', 'Testtube', 'Textbook', 'Textile', 'Thali', 'Thermometer', 'Thermos', 'Thermostat', 'Thimble', 'Thinner', 'Thorn', 'Thread', 'Thresher', 'Throne', 'Throttle', 'Thumbtack', 'Thyme', 'Tiara', 'Ticket', 'Tie', 'Tiffin', 'Tile', 'Tiller', 'Timber', 'Timepiece', 'Timer', 'Tin', 'Tinder', 'Tinfoil', 'Tinsel', 'Tint', 'Tire', 'Tissue', 'Toaster', 'Tobacco', 'Toboggan', 'Toffee', 'Toga', 'Toggle', 'Toilet', 'Token', 'Toll', 'Tomato', 'Tomb', 'Tome', 'Tongs', 'Tongue', 'Tonic', 'Tool', 'Toolbox', 'Tooth', 'Toothbrush', 'Toothpaste', 'Toothpick', 'Top', 'Topaz', 'Torch', 'Torpedo', 'Tortilla', 'Tote', 'Totem', 'Touchpad', 'Touchscreen', 'Toupee', 'Tourniquet', 'Tow', 'Towel', 'Tower', 'Toy', 'Track', 'Tractor', 'Trade', 'Traffic', 'Trailer', 'Train', 'Trampoline', 'Trance', 'Transistor', 'Transmitter', 'Trap', 'Trapdoor', 'Trash', 'Trashcan', 'Travelbag', 'Trawler', 'Tray', 'Treadmill', 'Treasure', 'Tree', 'Trellis', 'Trench', 'Triangle', 'Tricycle', 'Trident', 'Trigger', 'Trim', 'Trimmer', 'Trinket', 'Tripod', 'Trolley', 'Trombone', 'Trophy', 'Trough', 'Trouser', 'Trousers', 'Trowel', 'Truck', 'Trumpet', 'Trunk', 'Truss', 'Tub', 'Tuba', 'Tube', 'Tubelight', 'Tuber', 'Tuck', 'Tuft', 'Tug', 'Tugboat', 'Tulip', 'Tumbler', 'Tunic', 'Tunnel', 'Turban', 'Turbine', 'Turf', 'Turmeric', 'Turnip', 'Turnstile', 'Turntable', 'Turpentine', 'Turret', 'Tusk', 'Tutu', 'Tuxedo', 'TV', 'Tweezers', 'Twig', 'Twill', 'Twin', 'Twine', 'Twist', 'Typewriter', 'Tyre'],
  },
  U: {
    name: ['Ubaid', 'Uday', 'Udaya', 'Udit', 'Ujwal', 'Uma', 'Umar', 'Umesh', 'Umma', 'Unni', 'Unnikrishnan', 'Upasana', 'Urja', 'Urmila', 'Urvashi', 'Usha', 'Usman', 'Uthara', 'Utkarsh', 'Uttam'],
    place: ['Udaipur', 'Udhampur', 'Udupi', 'Uganda', 'Ujjain', 'Ukraine', 'Ulan Bator', 'Ulm', 'Ulster', 'Umbria', 'Umm Al Quwain', 'United Kingdom', 'United States', 'Unnao', 'Uppsala', 'Urals', 'Urbana', 'Uruguay', 'Utah', 'Utrecht', 'Uttarakhand', 'Uttar Pradesh', 'Uzbekistan'],
    animal: ['Uakari', 'Uguisu', 'Umbrellabird', 'Unicorn', 'Urchin', 'Urial', 'Uromastyx'],
    thing: ['Ukulele', 'Ulster', 'Umbrella', 'Undershirt', 'Underwear', 'Unicycle', 'Uniform', 'Unit', 'Upma', 'Uppuma', 'Uranium', 'Urn', 'USB', 'Utensil', 'Uthappam'],
  },
  V: {
    name: ['Vaibhav', 'Vaishakh', 'Vaishali', 'Vaishnav', 'Vaishnavi', 'Valerie', 'Vallabh', 'Valli', 'Vamsi', 'Vandana', 'Vanessa', 'Vani', 'Varsha', 'Varun', 'Vasanth', 'Vasantha', 'Vasu', 'Vasudev', 'Vasudha', 'Ved', 'Vedant', 'Vedika', 'Veena', 'Veer', 'Veera', 'Velu', 'Venkat', 'Venkatesh', 'Venu', 'Venugopal', 'Vera', 'Veronica', 'Vibha', 'Victor', 'Victoria', 'Vidya', 'Vignesh', 'Vihaan', 'Vijay', 'Vijaya', 'Vikas', 'Vikram', 'Vimal', 'Vimala', 'Vinay', 'Vinaya', 'Vincent', 'Vineeth', 'Vinita', 'Vinod', 'Vipin', 'Virat', 'Virender', 'Virginia', 'Vishal', 'Vishnu', 'Vishwanath', 'Viswanathan', 'Vittal', 'Vivek', 'Vivian'],
    place: ['Vadodara', 'Vaikom', 'Valapattanam', 'Valencia', 'Valladolid', 'Valletta', 'Valparaiso', 'Vancouver', 'Varanasi', 'Varkala', 'Varna', 'Vatican', 'Vellore', 'Vembanad', 'Venice', 'Veracruz', 'Vermont', 'Verona', 'Versailles', 'Victoria', 'Vienna', 'Vietnam', 'Vigo', 'Vijayawada', 'Vilnius', 'Vindhya', 'Virginia', 'Visakhapatnam', 'Vizag', 'Vladivostok', 'Volga', 'Vyttila'],
    animal: ['Vampire Bat', 'Vaquita', 'Veery', 'Vervet', 'Vicuna', 'Viper', 'Vireo', 'Vole', 'Vulture'],
    thing: ['Vacuum', 'Vada', 'Valance', 'Vale', 'Valentine', 'Valise', 'Valve', 'Van', 'Vane', 'Vanilla', 'Vanity', 'Vaporizer', 'Varnish', 'Vase', 'Vat', 'Vault', 'Vector', 'Veil', 'Vein', 'Velcro', 'Velvet', 'Veneer', 'Venetian', 'Vent', 'Ventilator', 'Veranda', 'Vessel', 'Vest', 'Vial', 'Vibraphone', 'Vise', 'Video', 'Vignette', 'Villa', 'Vine', 'Vinegar', 'Vinyl', 'Viola', 'Violet', 'Violin', 'Visor', 'Vitamin', 'Vodka', 'Voice', 'Volleyball', 'Voltmeter', 'Vortex', 'Voucher', 'Vowel', 'Vuvuzela'],
  },
  W: {
    name: ['Wade', 'Wafa', 'Wahid', 'Wajid', 'Walid', 'Walker', 'Wallace', 'Walter', 'Wanda', 'Warren', 'Wasim', 'Wayne', 'Wendy', 'Wesley', 'Whitney', 'Wilbur', 'Wilda', 'Wilfred', 'Will', 'William', 'Willie', 'Willow', 'Wilma', 'Wilson', 'Winifred', 'Winnie', 'Winston', 'Wyatt'],
    place: ['Waco', 'Wadakkanchery', 'Wagah', 'Waikiki', 'Wales', 'Walla Walla', 'Warangal', 'Wardha', 'Warsaw', 'Warwick', 'Washington', 'Waterford', 'Waterloo', 'Watford', 'Wayanad', 'Wellington', 'Wembley', 'West Bengal', 'West Indies', 'Westminster', 'Wichita', 'Wigan', 'Wiltshire', 'Wimbledon', 'Winchester', 'Windhoek', 'Windsor', 'Winnipeg', 'Wisconsin', 'Wolverhampton', 'Woodstock', 'Worcester', 'Wuhan', 'Wuppertal', 'Wyoming'],
    animal: ['Wallaby', 'Walrus', 'Warbler', 'Warthog', 'Wasp', 'Water Buffalo', 'Weasel', 'Weaver', 'Weevil', 'Whale', 'Whippet', 'Whitefish', 'Whooper', 'Wildcat', 'Wildebeest', 'Wolf', 'Wolverine', 'Wombat', 'Woodchuck', 'Woodcock', 'Woodpecker', 'Worm', 'Wren'],
    thing: ['Wad', 'Wafer', 'Waffle', 'Wagon', 'Waistband', 'Waistcoat', 'Walker', 'Walkietalkie', 'Wall', 'Wallet', 'Wallpaper', 'Walnut', 'Wand', 'Wardrobe', 'Ware', 'Warhead', 'Washbasin', 'Washcloth', 'Washer', 'Washstand', 'Wastebasket', 'Watch', 'Watchband', 'Water', 'Waterbottle', 'Watercolor', 'Wateringcan', 'Watermelon', 'Waterproof', 'Wattmeter', 'Wave', 'Wax', 'Weapon', 'Weathervane', 'Web', 'Webcam', 'Website', 'Wedge', 'Weed', 'Weeder', 'Weight', 'Welder', 'Well', 'Wetsuit', 'Wharf', 'Wheat', 'Wheel', 'Wheelbarrow', 'Wheelchair', 'Whetstone', 'Whey', 'Whip', 'Whisk', 'Whisker', 'Whiskey', 'Whistle', 'Whiteboard', 'Wick', 'Wicker', 'Wicket', 'Widget', 'Wig', 'Wigwam', 'Winch', 'Wind', 'Windmill', 'Window', 'Windowsill', 'Windshield', 'Wine', 'Wineglass', 'Wing', 'Wiper', 'Wire', 'Wireless', 'Wishbone', 'Wok', 'Wood', 'Woodwind', 'Woodwork', 'Wool', 'Workbench', 'Workshop', 'World', 'Worm', 'Wrap', 'Wrapper', 'Wreath', 'Wrench', 'Wristband', 'Wristwatch', 'Writingpad'],
  },
  X: {
    name: ['Xander', 'Xavier', 'Xena', 'Xenia', 'Xerxes', 'Ximena', 'Xiomara', 'Xochitl'],
    place: ['Xalapa', 'Xanten', 'Xiamen', 'Xian', 'Xichang', 'Xining', 'Xochimilco', 'Xuzhou'],
    animal: ['X-ray Fish', 'Xantus', 'Xenops', 'Xerus', 'Xiphosura'],
    thing: ['X-ray', 'Xanthan', 'Xenon', 'Xerox', 'Xmas Tree', 'Xylophone'],
  },
  Y: {
    name: ['Yadav', 'Yadhu', 'Yagnesh', 'Yahya', 'Yamini', 'Yamuna', 'Yash', 'Yashoda', 'Yashwant', 'Yasir', 'Yasmin', 'Yasmine', 'Yatin', 'Yogesh', 'Yogi', 'Yohanan', 'Yolanda', 'Yusuf', 'Yuvraj', 'Yvonne'],
    place: ['Yakima', 'Yakutsk', 'Yalta', 'Yamuna', 'Yangon', 'Yaounde', 'Yarkand', 'Yarmouth', 'Yaroslavl', 'Yavatmal', 'Yazd', 'Yellowstone', 'Yemen', 'Yerevan', 'Yerkes', 'Yokohama', 'Yonkers', 'York', 'Yorkshire', 'Yosemite', 'Youngstown', 'Ypres', 'Yucatan', 'Yukon', 'Yuma', 'Yunnan'],
    animal: ['Yak', 'Yellowjacket', 'Yellowtail', 'Yorkie', 'Yucca Moth'],
    thing: ['Yacht', 'Yakitori', 'Yam', 'Yard', 'Yardstick', 'Yarn', 'Yarrow', 'Yawl', 'Yearbook', 'Yeast', 'Yellow', 'Yoghurt', 'Yogurt', 'Yoke', 'Yolk', 'Yo-yo', 'Yoyo', 'Yucca', 'Yule Log'],
  },
  Z: {
    name: ['Zac', 'Zach', 'Zachariah', 'Zachary', 'Zaheer', 'Zahir', 'Zaid', 'Zain', 'Zainab', 'Zaire', 'Zakir', 'Zander', 'Zara', 'Zayd', 'Zeba', 'Zebedee', 'Zeke', 'Zelda', 'Zena', 'Zenia', 'Zenith', 'Zeus', 'Zia', 'Zita', 'Zoe', 'Zoey', 'Zoya', 'Zubin', 'Zulekha', 'Zuri'],
    place: ['Zagreb', 'Zahedan', 'Zaire', 'Zambezi', 'Zambia', 'Zamboanga', 'Zanzibar', 'Zaragoza', 'Zaria', 'Zealand', 'Zhengzhou', 'Zhitomir', 'Zhuhai', 'Zimbabwe', 'Zomba', 'Zurich', 'Zwickau'],
    animal: ['Zebra', 'Zebu', 'Zedonk', 'Zokor', 'Zonkey', 'Zorilla', 'Zorse'],
    thing: ['Zapper', 'Zebra Crossing', 'Zero', 'Zest', 'Zester', 'Zigzag', 'Zinc', 'Zinnia', 'Zip', 'Zipper', 'Zither', 'Zodiac', 'Zombie', 'Zone', 'Zoom', 'Zucchini', 'Zwieback'],
  },
};

export const NPAT_DICTIONARY_ML: Record<string, CategoryDictionary> = {
  'ക': { name: ['കമൽ', 'കാർത്തിക്', 'കാവ്യ', 'കണ്ണൻ', 'കല്യാണി', 'കൃഷ്ണ', 'കുമാർ'], place: ['കൊച്ചി', 'കണ്ണൂർ', 'കോട്ടയം', 'കൊല്ലം', 'കാസർഗോഡ്', 'കൽപ്പറ്റ', 'കോഴിക്കോട്'], animal: ['കുരങ്ങൻ', 'കടുവ', 'കാക്ക', 'കഴുത', 'കരടി', 'കീരി'], thing: ['കപ്പ', 'കസേര', 'കുട', 'കത്തി', 'കല്ല്', 'കട്ടിൽ', 'കൈതച്ചക്ക'] },
  'ച': { name: ['ചാക്കോ', 'ചിത്ര', 'ചന്തു', 'ചന്ദ്രൻ', 'ചാർളി'], place: ['ചാലക്കുടി', 'ചെന്നൈ', 'ചങ്ങനാശ്ശേരി', 'ചേർത്തല', 'ചിറ്റൂർ'], animal: ['ചെന്നായ', 'ചിലന്തി', 'ചീവീട്', 'ചെമ്മീൻ', 'ചേര'], thing: ['ചായ', 'ചക്ക', 'ചട്ടി', 'ചവിട്ടി', 'ചെരുപ്പ്', 'ചൂല്'] },
  'ട': { name: ['ടോമി', 'ടിന്റു', 'ടീന', 'ടോം'], place: ['ടോക്കിയോ', 'ടാറ്റാനഗർ', 'ടൊറന്റോ'], animal: ['ടർക്കി', 'ടൈഗർ', 'ടൂക്കൻ'], thing: ['ടേബിൾ', 'ടോർച്ച്', 'ടയർ', 'ടാപ്പ്', 'ടിക്കറ്റ്', 'ടിവി'] },
  'ത': { name: ['തമ്പി', 'തേജസ്', 'താര', 'തങ്കപ്പൻ', 'തോമസ്'], place: ['തൃശ്ശൂർ', 'തിരുവനന്തപുരം', 'തഞ്ചാവൂർ', 'തലശ്ശേരി', 'തിരുവല്ല'], animal: ['തത്ത', 'തവള', 'താറാവ്', 'തേൾ', 'തിമിംഗലം'], thing: ['തേങ്ങ', 'തൂവാല', 'താക്കോൽ', 'തൂമ്പ', 'തൊപ്പി', 'തേൻ'] },
  'പ': { name: ['പ്രണവ്', 'പ്രിയ', 'പാർവതി', 'പവിത്ര', 'പ്രകാശ്'], place: ['പാലക്കാട്', 'പത്തനംതിട്ട', 'പാരീസ്', 'പൂനെ', 'പൊന്നാനി'], animal: ['പൂച്ച', 'പുലി', 'പരുന്ത്', 'പശു', 'പന്നി', 'പാമ്പ്'], thing: ['പുട്ട്', 'പഴം', 'പെൻസിൽ', 'പുസ്തകം', 'പന്ത്', 'പാത്രം', 'പപ്പടം'] },
  'മ': { name: ['മീര', 'മനു', 'മോഹൻ', 'മഞ്ജു', 'മഹേഷ്'], place: ['മൂന്നാർ', 'മലപ്പുറം', 'മുംബൈ', 'മധുര', 'മൈസൂർ'], animal: ['മുയൽ', 'മയിൽ', 'മീൻ', 'മുതല', 'മരപ്പട്ടി'], thing: ['മാങ്ങ', 'മേശ', 'മുളക്', 'മൊബൈൽ', 'മാല', 'മുത്തുമണി'] },
  'ര': { name: ['രാഹുൽ', 'രേഷ്മ', 'രമേശ്', 'രാജു', 'രവി', 'രാധ'], place: ['റാന്നി', 'രാജസ്ഥാൻ', 'റോം', 'റഷ്യ', 'രാമേശ്വരം'], animal: ['രാജവെമ്പാല', 'രോഹി'], thing: ['റബ്ബർ', 'രസം', 'റേഡിയോ', 'റൊട്ടി', 'രഥം'] },
  'വ': { name: ['വിജയ്', 'വീണ', 'വിഷ്ണു', 'വിനോദ്', 'വിവേക്'], place: ['വർക്കല', 'വയനാട്', 'വൈറ്റില', 'വൈക്കം', 'വാരണാസി'], animal: ['വവ്വാൽ', 'വണ്ട്', 'വരയാട്'], thing: ['വട', 'വിളക്ക്', 'വാഴപ്പഴം', 'വണ്ടി', 'വല', 'വാൾ'] },
  'അ': { name: ['അപ്പു', 'അമ്മു', 'അർജുൻ', 'അനിൽ', 'അരുൺ', 'അഞ്ജലി'], place: ['അങ്കമാലി', 'അമേരിക്ക', 'അമ്പലപ്പുഴ', 'അഹമ്മദാബാദ്'], animal: ['അണ്ണാൻ', 'അരയന്നം', 'അട്ട'], thing: ['അപ്പം', 'അരി', 'അലമാര', 'അച്ചാർ', 'അവിയിൽ'] },
  'ആ': { name: ['ആനന്ദ്', 'ആര്യ', 'ആദർശ്', 'ആശ'], place: ['ആലപ്പുഴ', 'ആലുവ', 'ആഗ്ര', 'ആഫ്രിക്ക'], animal: ['ആന', 'ആട്', 'ആമ'], thing: ['ആപ്പിൾ', 'ആണി', 'ആനക്കൊമ്പ്', 'ആൽബം'] },
  'ന': { name: ['നിതിൻ', 'നിഷ', 'നന്ദു', 'നവീൻ', 'നീതു'], place: ['നിലമ്പൂർ', 'നേപ്പാൾ', 'നാഗ്പൂർ', 'നെയ്യാറ്റിൻകര'], animal: ['നായ', 'നരി', 'ഞണ്ട്', 'നത്തക്ക'], thing: ['നാരങ്ങ', 'നൂൽ', 'നെയ്', 'നെല്ല്', 'നോട്ട്ബുക്ക്'] },
  'ല': { name: ['ലക്ഷ്മി', 'ലാലു', 'ലിജോ', 'ലത'], place: ['ലണ്ടൻ', 'ലക്ഷദ്വീപ്', 'ലഖ്നൗ', 'ലഡാക്ക്'], animal: ['ലംഗൂർ', 'ലാമ'], thing: ['ലഡ്ഡു', 'ലാമ്പ്', 'ലോട്ടറി'] },
  'ശ': { name: ['ശരത്', 'ശിൽപ', 'ശങ്കർ', 'ശിവ', 'ശ്രേയ'], place: ['ഷൊർണൂർ', 'ശബരിമല', 'ഷിംല'], animal: ['ശലഭം', 'ശംഖ്'], thing: ['ശർക്കര', 'ശംഖ്', 'ഷർട്ട്'] },
  'സ': { name: ['സുരേഷ്', 'സ്നേഹ', 'സൂര്യ', 'സച്ചിൻ', 'സന്ദീപ്'], place: ['സേലം', 'സിഡ്നി', 'സൂററ്റ്', 'സിംഗപ്പൂർ'], animal: ['സിംഹം', 'സ്രാവ്', 'സീബ്ര'], thing: ['സാമ്പാർ', 'സൈക്കിൾ', 'സോപ്പ്', 'സൂചി', 'സഞ്ചി'] },
  'ജ': { name: ['ജയൻ', 'ജിൻസി', 'ജോസ്', 'ജോൺ', 'ജ്യോതി'], place: ['ജയ്പൂർ', 'ജപ്പാൻ', 'ജമ്മു', 'ജർമ്മനി'], animal: ['ജിറാഫ്', 'ജാഗ്വാർ', 'ജെല്ലിഫിഷ്'], thing: ['ജനൽ', 'ജഗ്ഗ്', 'ജിലേബി', 'ജാക്കറ്റ്'] },
  'ബ': { name: ['ബാലൻ', 'ബിനു', 'ബാബു', 'ബേബി'], place: ['ബേക്കൽ', 'ബാംഗ്ലൂർ', 'ബർലിൻ', 'ബീഹാർ'], animal: ['ബട്ടർഫ്ലൈ', 'ബഫല്ലോ', 'ബെയർ'], thing: ['ബക്കറ്റ്', 'ബസ്', 'ബോൾ', 'ബെഞ്ച്', 'ബുക്ക്'] },
};

function normalizeEnglish(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j];
    }
  }
  return prev[b.length];
}

function hasRepeatedGibberish(word: string): boolean {
  const letters = word.replace(/\s+/g, '');
  if (letters.length < 2) return true;
  // Reject 3+ identical characters in a row (e.g., "aaaa", "azzz")
  if (/(.)\1\1/.test(letters)) return true;
  // Reject English words of length >= 3 with zero vowels (excluding common 'my', 'by', 'fly', 'sky', 'gym', 'dry', 'fry', 'cry', 'try', 'spy')
  if (/^[a-z]{3,}$/.test(letters) && !/[aeiouy]/.test(letters)) return true;
  return false;
}

/**
 * Checks if a user word starts with targetLetter and belongs to the curated dictionary
 * (allowing minor spelling typo via Levenshtein distance <= 1 for words >= 4 chars).
 */
export function isInNpatDictionary(
  rawWord: string,
  targetLetter: string,
  category: NpatCategoryKey,
  scriptMode: ScriptMode
): boolean {
  const trimmed = rawWord.trim();
  if (trimmed.length < 2) return false;

  if (scriptMode === 'malayalam') {
    if (!trimmed.startsWith(targetLetter)) return false;
    const bank = NPAT_DICTIONARY_ML[targetLetter]?.[category] ?? [];
    if (bank.includes(trimmed)) return true;
    // Also check across all Malayalam buckets matching prefix
    for (const group of Object.values(NPAT_DICTIONARY_ML)) {
      if (group[category]?.some((item) => item === trimmed || levenshteinDistance(item, trimmed) <= 1)) {
        return true;
      }
    }
    return false;
  }

  const norm = normalizeEnglish(trimmed);
  if (norm.length < 2 || hasRepeatedGibberish(norm)) return false;
  const letterKey = targetLetter.trim().toUpperCase();
  if (!norm.startsWith(letterKey.toLowerCase())) return false;

  const list = NPAT_DICTIONARY_EN[letterKey]?.[category] ?? [];
  const compactNorm = norm.replace(/[\s'-]/g, '');

  for (const candidate of list) {
    const cNorm = normalizeEnglish(candidate);
    const cCompact = cNorm.replace(/[\s'-]/g, '');
    if (norm === cNorm || compactNorm === cCompact) {
      return true;
    }
  }

  // Minor spelling tolerance (Levenshtein distance <= 1 for words >= 4 letters)
  if (compactNorm.length >= 4) {
    for (const candidate of list) {
      const cCompact = normalizeEnglish(candidate).replace(/[\s'-]/g, '');
      if (Math.abs(cCompact.length - compactNorm.length) > 1) continue;
      if (levenshteinDistance(compactNorm, cCompact) <= 1) {
        return true;
      }
    }
  }

  return false;
}

const onlineCache = new Map<string, boolean>();

const CATEGORY_HINTS: Record<NpatCategoryKey, RegExp> = {
  name: /(given name|surname|actor|actress|singer|politician|cricketer|player|author|poet|name|person|born)/i,
  place: /(city|town|village|country|state|district|municipality|capital|island|river|mountain|region|continent|place|located in)/i,
  animal: /(species|genus|bird|mammal|fish|reptile|amphibian|insect|animal|wildlife|breed|marine)/i,
  thing: /(fruit|vegetable|dish|food|tool|instrument|device|object|furniture|garment|vehicle|plant|material|substance|item|used for)/i,
};

/**
 * Optional online Wikipedia API fallback when user enters an obscure real word not in the offline dictionary.
 * Safe no-op in offline / test mode.
 */
export async function lookupNpatOnlineFallback(
  rawWord: string,
  targetLetter: string,
  category: NpatCategoryKey,
  scriptMode: ScriptMode
): Promise<boolean> {
  if (import.meta.env.MODE === 'test') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  const trimmed = rawWord.trim();
  if (trimmed.length < 3 || scriptMode !== 'english') return false;
  const norm = normalizeEnglish(trimmed);
  if (!norm || hasRepeatedGibberish(norm)) return false;
  if (!norm.startsWith(targetLetter.trim().toLowerCase())) return false;

  const cacheKey = `${category}:${norm}`;
  if (onlineCache.has(cacheKey)) {
    return onlineCache.get(cacheKey)!;
  }

  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(trimmed)}&srlimit=3&format=json&origin=*`;
    const res = await fetch(url, { signal: AbortSignal.timeout(2200) });
    if (!res.ok) {
      onlineCache.set(cacheKey, false);
      return false;
    }
    const data = (await res.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string }> };
    };
    const hits = data?.query?.search ?? [];
    const hint = CATEGORY_HINTS[category];
    const matched = hits.some((h) => {
      const titleNorm = normalizeEnglish(h.title ?? '');
      const snippet = h.snippet ?? '';
      const titleMatches =
        titleNorm === norm ||
        titleNorm.startsWith(`${norm} `) ||
        levenshteinDistance(titleNorm, norm) <= 1;
      return titleMatches && hint.test(snippet);
    });
    onlineCache.set(cacheKey, matched);
    return matched;
  } catch {
    onlineCache.set(cacheKey, false);
    return false;
  }
}
